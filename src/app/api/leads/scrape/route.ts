import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { saveLeadContactName } from "@/lib/contact-name";
import { LeadDuplicateAnalyzer } from "@/lib/dedup";
import { serializeLead } from "@/lib/lead-serializer";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { scrapeLeadsRealtime } from "@/lib/scraper";
import { getEffectiveSettings } from "@/lib/settings";
import type { LeadDTO } from "@/lib/types";

const scrapeSchema = z.object({
  category: z.string().trim().min(2, "Business category is required").max(80),
  city: z.string().trim().min(2, "City is required").max(80),
  count: z.coerce.number().int().min(1).max(50).default(10),
  requireEmail: z.boolean().default(true),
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

    const { category, city, count, requireEmail } = parsed.data;
    const [settings, dedupAnalyzer] = await Promise.all([
      getEffectiveSettings(),
      LeadDuplicateAnalyzer.loadFromDatabase(),
    ]);
    const createdLeads: LeadDTO[] = [];
    let noEmailSkipped = 0;

    emitRealtimeEvent({ type: "stage", stage: 1, label: "Find Leads" });

    const { provider, warning } = await scrapeLeadsRealtime({
      category,
      city,
      count,
      settings,
      dedup: {
        requireEmail,
        checkPreCrawl: (info) => dedupAnalyzer.check(info),
        checkPostCrawl: (candidate) => dedupAnalyzer.check(candidate),
        onSkipped: (businessName, reason) => {
          dedupAnalyzer.skippedCount++;
          if (dedupAnalyzer.skippedCount <= 8) {
            emitActivityLog({
              stage: 1,
              level: "warning",
              message: `Duplicate skipped: ${businessName} (${reason})`,
            });
          }
        },
        onNoEmailSkipped: (businessName) => {
          noEmailSkipped++;
          if (noEmailSkipped <= 6) {
            emitActivityLog({
              stage: 2,
              level: "info",
              message: `Skipped (no public email found): ${businessName}`,
            });
          }
        },
      },
      onCandidate: async (c) => {
        if (requireEmail && !c.extractedEmail) {
          noEmailSkipped++;
          return;
        }
        // Final safety check & lock-in inside current batch so duplicates are never inserted
        const finalCheck = dedupAnalyzer.check(c);
        if (finalCheck.isDuplicate) {
          dedupAnalyzer.skippedCount++;
          return;
        }
        dedupAnalyzer.remember(c);

        emitRealtimeEvent({ type: "stage", stage: 2, label: "Collect Data" });
        const created = await prisma.lead.create({
          data: {
            slug: c.slug,
            businessName: c.businessName,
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
            websiteStatus: c.websiteStatus,
            pipelineStage: 2,
            emailStatus: "NOT_SENT",
            sourceProvider: c.sourceProvider,
          },
          include: { emails: { orderBy: { createdAt: "asc" } } },
        });

        if (c.contactName) {
          await saveLeadContactName(created.id, c.contactName).catch(() => {});
        }

        const dto = serializeLead(created);
        createdLeads.push(dto);
        emitRealtimeEvent({ type: "lead:created", lead: dto });
        emitActivityLog({
          stage: 2,
          level: "success",
          leadId: dto.id,
          message: `Found ${dto.businessName}${c.contactName ? ` (${c.contactName})` : ""} · ${dto.extractedEmail || "No Email"}`,
        });
      },
    });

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
      return NextResponse.json(
        {
          error: `No live businesses found for "${category}" in ${city} via ${provider}. For niche/custom categories like "${category}", add a FREE Serper.dev Google Maps API Key (2,500 free searches, no credit card) in /settings!`,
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
