import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { saveLeadContactMeta } from "@/lib/contact-name";
import { LeadDuplicateAnalyzer } from "@/lib/dedup";
import { verifyEmailMxDeliverability } from "@/lib/deliverability";
import { cleanScrapedBusinessName, computeGoldLeadScore } from "@/lib/lead-quality";
import { serializeLead } from "@/lib/lead-serializer";
import { scrapeViaLinkedInSerper } from "@/lib/linkedin-scraper";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { scrapeLeadsRealtime, type ScrapedBusinessCandidate } from "@/lib/scraper";
import { getEffectiveSettings } from "@/lib/settings";
import type { LeadDTO } from "@/lib/types";
import { buildNoWebsitePainPointAudit } from "@/lib/website-audit";

export const runtime = "nodejs";
export const maxDuration = 60;

const scrapeSchema = z.object({
  category: z.string().trim().min(2, "Business category is required").max(80),
  city: z.string().trim().min(2, "City is required").max(80),
  count: z.coerce.number().int().min(1).max(50).default(10),
  requireEmail: z.boolean().default(true),
  source: z.enum(["google_maps", "linkedin"]).default("google_maps"),
  roleFilter: z
    .enum(["all", "founder_owner", "ceo_president", "doctor_practice", "partner_director"])
    .default("all"),
  offerType: z.enum(["website", "erp_system", "ai_automation", "client_portal"]).optional(),
  targetCountry: z.enum(["us", "ca", "gb", "au", "ae"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = scrapeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid search parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { category, city, count, requireEmail, source, roleFilter } = parsed.data;
    const [settings, dedupAnalyzer] = await Promise.all([
      getEffectiveSettings(),
      LeadDuplicateAnalyzer.loadFromDatabase(),
    ]);
    const offerType = parsed.data.offerType ?? settings.defaultOfferType ?? "website";
    const targetCountry = parsed.data.targetCountry ?? settings.defaultCountry ?? "us";
    const createdLeads: LeadDTO[] = [];
    let noEmailSkipped = 0;

    emitRealtimeEvent({ type: "stage", stage: 1, label: "Find Leads" });

    const dedupHooks = {
      requireEmail,
      checkPreCrawl: (info: {
        businessName: string;
        city: string;
        existingWebsite?: string | null;
        extractedEmail?: string | null;
        phone?: string | null;
      }) => dedupAnalyzer.check(info),
      checkPostCrawl: (candidate: ScrapedBusinessCandidate) => dedupAnalyzer.check(candidate),
      onSkipped: (businessName: string, reason: string) => {
        dedupAnalyzer.skippedCount++;
        if (dedupAnalyzer.skippedCount <= 8) {
          emitActivityLog({
            stage: 1,
            level: "warning",
            message: `Duplicate skipped: ${businessName} (${reason})`,
          });
        }
      },
      onNoEmailSkipped: (businessName: string) => {
        noEmailSkipped++;
        if (noEmailSkipped <= 6) {
          emitActivityLog({
            stage: 2,
            level: "info",
            message: `Skipped (no public email found): ${businessName}`,
          });
        }
      },
    };

    const handleCandidate = async (c: ScrapedBusinessCandidate) => {
      if (requireEmail && !c.extractedEmail) {
        noEmailSkipped++;
        return;
      }
      const finalCheck = dedupAnalyzer.check(c);
      if (finalCheck.isDuplicate) {
        dedupAnalyzer.skippedCount++;
        return;
      }
      dedupAnalyzer.remember(c);

      emitRealtimeEvent({ type: "stage", stage: 2, label: "Collect Data" });
      const cleanedName = cleanScrapedBusinessName({
        rawName: c.businessName,
        existingWebsite: c.existingWebsite,
        extractedEmail: c.extractedEmail,
        scrapedPageTitle: c.scrapedPageTitle,
        fallbackCategory: c.category,
      });
      const painPoints =
        c.websitePainPoints ??
        buildNoWebsitePainPointAudit({
          businessName: cleanedName,
          city: c.city,
          rating: c.rating,
          reviewCount: c.reviewCount,
          websiteStatus: c.websiteStatus,
        });
      let mxValid: boolean | null = null;
      if (c.extractedEmail) {
        const mx = await verifyEmailMxDeliverability(c.extractedEmail).catch(() => null);
        if (mx) mxValid = mx.valid;
      }
      const leadScore = computeGoldLeadScore({
        businessName: cleanedName,
        extractedEmail: c.extractedEmail,
        mxValid,
        phone: c.phone,
        existingWebsite: c.existingWebsite,
        websiteStatus: c.websiteStatus,
        rating: c.rating,
        reviewCount: c.reviewCount,
        websitePainPoints: painPoints,
        facebookUrl: c.facebookUrl ?? null,
        instagramUrl: c.instagramUrl ?? null,
        contactName: c.contactName ?? null,
      });

      const created = await prisma.lead.create({
        data: {
          slug: c.slug,
          businessName: cleanedName,
          category: c.category,
          city: c.city,
          address: c.address,
          phone: c.phone,
          rating: c.rating,
          reviewCount: c.reviewCount,
          reviewsSummary: JSON.stringify(c.reviewsSummary),
          existingWebsite: c.existingWebsite,
          extractedEmail: c.extractedEmail,
          emailSource: c.emailSource,
          businessDescription: c.businessDescription,
          scrapedPageTitle: c.scrapedPageTitle,
          scrapedMetaDescription: c.scrapedMetaDescription,
          websitePainPoints: JSON.stringify(painPoints),
          websiteStatus: c.websiteStatus,
          offerType,
          targetCountry,
          pipelineStage: 2,
          emailStatus: "NOT_SENT",
          sourceProvider: c.sourceProvider,
          leadScore,
          mxValid,
          facebookUrl: c.facebookUrl ?? null,
          instagramUrl: c.instagramUrl ?? null,
          brandDnaJson: c.brandDna ? JSON.stringify(c.brandDna) : null,
        },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      });

      if (c.contactName || c.contactTitle || c.linkedinUrl) {
        await saveLeadContactMeta({
          leadId: created.id,
          contactName: c.contactName,
          contactTitle: c.contactTitle,
          linkedinUrl: c.linkedinUrl,
        }).catch(() => {});
      }

      const dto = serializeLead(created);
      dto.contactName = c.contactName ?? null;
      dto.contactTitle = c.contactTitle ?? null;
      dto.linkedinUrl = c.linkedinUrl ?? null;

      createdLeads.push(dto);
      emitRealtimeEvent({ type: "lead:created", lead: dto });
      emitActivityLog({
        stage: 2,
        level: "success",
        leadId: dto.id,
        message: `Found ${dto.businessName}${c.contactName ? ` (${c.contactName}${c.contactTitle ? ` · ${c.contactTitle}` : ""})` : ""} · ${dto.extractedEmail || "No Email"}`,
      });
    };

    let provider: string;
    let warning: string | undefined;

    if (source === "linkedin") {
      await scrapeViaLinkedInSerper({
        category,
        city,
        count,
        countryCode: targetCountry,
        roleFilter,
        apiKey: settings.serperApiKey,
        onCandidate: handleCandidate,
        dedup: dedupHooks,
      });
      provider = "linkedin_serper";
    } else {
      const res = await scrapeLeadsRealtime({
        category,
        city,
        count,
        countryCode: targetCountry,
        settings,
        onCandidate: handleCandidate,
        dedup: dedupHooks,
      });
      provider = res.provider;
      warning = res.warning;
    }

    emitRealtimeEvent({ type: "stage", stage: null });

    if (createdLeads.length === 0) {
      if (dedupAnalyzer.skippedCount > 0 || noEmailSkipped > 0) {
        const parts: string[] = [];
        if (dedupAnalyzer.skippedCount > 0) {
          parts.push(`${dedupAnalyzer.skippedCount} duplicate(s)`);
        }
        if (noEmailSkipped > 0) {
          parts.push(`${noEmailSkipped} without email`);
        }
        const msg = `0 new leads added for "${category}" in ${city} (${parts.join(" & ")} skipped). Try another city or business category!`;
        emitActivityLog({
          stage: 1,
          level: "info",
          message: msg,
        });
        return NextResponse.json({
          success: true,
          provider,
          warning: warning ?? null,
          count: 0,
          duplicatesSkipped: dedupAnalyzer.skippedCount,
          noEmailSkipped,
          allDuplicates: true,
          message: msg,
          leads: [],
        });
      }

      emitActivityLog({
        stage: 1,
        level: "warning",
        message: `No live businesses returned for "${category}" in ${city} via ${provider}.`,
      });
      const emptyHint =
        provider === "linkedin_serper"
          ? `No LinkedIn founder profiles matched "${category}" in ${city}. For smaller towns like ${city}, switch Lead Source to "Google Maps" or search a larger metro city.`
          : provider === "serper"
            ? `No live Google Maps businesses matched "${category}" in ${city}. Try a broader keyword (e.g. "Printing" instead of "${category}") or a nearby larger city.`
            : `No live businesses found for "${category}" in ${city} via ${provider}. For niche/custom categories like "${category}", add a FREE Serper.dev Google Maps API Key (2,500 free searches, no credit card) in /settings!`;

      return NextResponse.json(
        {
          error: emptyHint,
          provider,
          count: 0,
          duplicatesSkipped: 0,
          noEmailSkipped: 0,
          leads: [],
        },
        { status: 404 }
      );
    }

    const skipSummaryParts: string[] = [];
    if (dedupAnalyzer.skippedCount > 0) {
      skipSummaryParts.push(`${dedupAnalyzer.skippedCount} duplicate(s)`);
    }
    if (noEmailSkipped > 0) {
      skipSummaryParts.push(`${noEmailSkipped} without email`);
    }

    emitActivityLog({
      stage: 2,
      level: "success",
      message: `Completed live scrape: ${createdLeads.length} NEW lead(s) imported via ${provider}${skipSummaryParts.length > 0 ? ` (skipped ${skipSummaryParts.join(", ")})` : ""}.`,
    });

    return NextResponse.json({
      success: true,
      provider,
      warning: warning ?? null,
      count: createdLeads.length,
      duplicatesSkipped: dedupAnalyzer.skippedCount,
      noEmailSkipped,
      leads: createdLeads,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to scrape leads";
    emitActivityLog({ stage: 1, level: "error", message: `Scrape failed: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
