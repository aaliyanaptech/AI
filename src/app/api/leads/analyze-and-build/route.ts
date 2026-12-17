import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeAndBuildWebsite, ConfigurationError } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import {
  ensureContactFormSection,
  ensureInteractiveNicheCalculator,
  runAiDesignCriticPass,
} from "@/lib/demo-critic";
import { runDemoHtmlQa } from "@/lib/demo-qa";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import {
  generateNicheHeroImage,
  generateSecondaryShowcaseImage,
  injectHeroImageIntoDemoHtml,
  injectSecondaryImageIntoDemoHtml,
} from "@/lib/gemini-media";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import {
  safeJsonParse,
  type ClientBrandDna,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const buildSchema = z.object({
  leadId: z.string().min(1).optional(),
  leadIds: z.array(z.string().min(1)).max(10).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = buildSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide leadId or leadIds", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const ids = parsed.data.leadIds ?? (parsed.data.leadId ? [parsed.data.leadId] : []);
    if (ids.length === 0) {
      return NextResponse.json({ error: "No lead IDs provided" }, { status: 400 });
    }

    const settings = await getEffectiveSettings();
    const leads = await prisma.lead.findMany({ where: { id: { in: ids } } });
    if (leads.length === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const publicOrigin = resolvePublicOrigin(req).replace(/\/$/, "");
    const updatedLeads = [];

    for (const lead of leads) {
      const leadStartMs = Date.now();
      emitRealtimeEvent({ type: "stage", stage: 3, label: "AI Analysis" });
      emitActivityLog({
        stage: 3,
        level: "info",
        leadId: lead.id,
        message: `Running live AI audit & website generation for ${lead.businessName}...`,
      });

      const reviews = safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []);
      const painPoints = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);
      const brandDna = safeJsonParse<ClientBrandDna | null>(lead.brandDnaJson, null);
      const offerTrack = normalizeOfferTrack(lead.offerType);
      const country = resolveLeadCountry(lead.targetCountry, lead.city);
      const shouldGenImage = Boolean(settings.enableDemoAiImages && settings.geminiApiKey.trim());

      // Generate BOTH Hero + Secondary Services AI images IN PARALLEL with HTML build (adds 0s latency!)
      const [buildResult, heroImgSettled, secondaryImgSettled] = await Promise.all([
        analyzeAndBuildWebsite(
          {
            businessName: lead.businessName,
            category: lead.category,
            city: lead.city,
            address: lead.address,
            phone: lead.phone,
            rating: lead.rating,
            reviewCount: lead.reviewCount,
            reviewsSummary: reviews,
            existingWebsite: lead.existingWebsite,
            extractedEmail: lead.extractedEmail,
            businessDescription: lead.businessDescription,
            scrapedPageTitle: lead.scrapedPageTitle,
            scrapedMetaDescription: lead.scrapedMetaDescription,
            websitePainPoints: painPoints,
            brandDna,
            websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
              ? "NEEDS_REDESIGN"
              : "NO_WEBSITE") as WebsiteStatus,
            offerType: offerTrack,
            targetCountry: country.code,
          },
          settings
        ),
        shouldGenImage
          ? generateNicheHeroImage({
              businessName: lead.businessName,
              category: lead.category,
              city: lead.city,
              offerType: offerTrack,
              geminiApiKey: settings.geminiApiKey,
              timeoutMs: 12_500,
            }).catch(() => null)
          : Promise.resolve(null),
        shouldGenImage
          ? generateSecondaryShowcaseImage({
              businessName: lead.businessName,
              category: lead.category,
              city: lead.city,
              offerType: offerTrack,
              geminiApiKey: settings.geminiApiKey,
              timeoutMs: 12_500,
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      const { audit, modelUsed } = buildResult;
      let finalHtml = buildResult.html;
      let heroImageBase64: string | null = null;
      let secondaryImageBase64: string | null = null;

      if (heroImgSettled?.base64) {
        heroImageBase64 = heroImgSettled.base64;
        const imageUrl = `${publicOrigin}/api/demo-image/${encodeURIComponent(lead.slug)}`;
        finalHtml = injectHeroImageIntoDemoHtml({
          html: finalHtml,
          imageUrl,
          businessName: lead.businessName,
          category: lead.category,
        });
      }
      if (secondaryImgSettled?.base64) {
        secondaryImageBase64 = secondaryImgSettled.base64;
        const secondaryUrl = `${publicOrigin}/api/demo-image/${encodeURIComponent(lead.slug)}?slot=secondary`;
        finalHtml = injectSecondaryImageIntoDemoHtml({
          html: finalHtml,
          imageUrl: secondaryUrl,
          businessName: lead.businessName,
          category: lead.category,
        });
      }

      // Guarantee every website demo has a working Niche Interactive Micro-Calculator + #contact form
      if (offerTrack === "website") {
        finalHtml = ensureInteractiveNicheCalculator({
          html: finalHtml,
          businessName: lead.businessName,
          category: lead.category,
          city: lead.city,
          currencySymbol: country.currencySymbol,
          detectedServices: brandDna?.detectedServices ?? [],
        });
      }
      finalHtml = ensureContactFormSection({
        html: finalHtml,
        businessName: lead.businessName,
        category: lead.category,
        city: lead.city,
        phone: lead.phone,
        address: lead.address,
      });

      // Pass 1 Automated QA check
      let qaReport = runDemoHtmlQa({
        html: finalHtml,
        businessName: lead.businessName,
      });

      // Pass 2 Automatic AI Design Critic Self-Upgrade (runs right during AI Build when budget permits!)
      let criticApplied = false;
      const elapsedMs = Date.now() - leadStartMs;
      const remainingForCritic = 52_000 - elapsedMs;
      if (ids.length === 1 && remainingForCritic >= 5000) {
        const criticRes = await runAiDesignCriticPass({
          html: finalHtml,
          businessName: lead.businessName,
          category: lead.category,
          city: lead.city,
          qaReport,
          brandDna,
          settings,
          budgetMs: Math.min(12_000, remainingForCritic),
        }).catch(() => null);
        if (criticRes?.html) {
          finalHtml = criticRes.html;
          criticApplied = true;
          qaReport = runDemoHtmlQa({
            html: finalHtml,
            businessName: lead.businessName,
          });
        }
      }

      emitRealtimeEvent({ type: "stage", stage: 4, label: "Build Website" });

      const updated = await prisma.lead.update({
        where: { id: lead.id },
        data: {
          aiAuditSummary: JSON.stringify(audit),
          generatedHtml: finalHtml,
          demoQaJson: JSON.stringify(qaReport),
          ...(heroImageBase64 ? { heroImageBase64 } : {}),
          ...(secondaryImageBase64 ? { secondaryImageBase64 } : {}),
          proposalJson: null, // Invalidate stale proposal so next view reflects fresh audit & offer track
          pipelineStage: Math.max(lead.pipelineStage, 4),
        },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      });

      const [meta, track] = await Promise.all([
        getLeadContactMetaById(lead.id).catch(() => null),
        getLeadTrackingSummary(lead.id).catch(() => null),
      ]);
      const dto = serializeLead(updated, {
        includeHtml: true,
        hasHeroImage: Boolean(heroImageBase64 || updated.heroImageBase64),
        hasSecondaryImage: Boolean(secondaryImageBase64 || updated.secondaryImageBase64),
        hasPitchAudio: Boolean(updated.pitchAudioBase64),
      });
      if (meta) {
        dto.contactName = meta.contactName || null;
        dto.contactTitle = meta.contactTitle || null;
        dto.linkedinUrl = meta.linkedinUrl || null;
      }
      dto.openCount = track?.openCount ?? 0;
      dto.lastOpenedAt = track?.lastOpenedAt ?? null;
      dto.clickCount = track?.clickCount ?? 0;
      dto.lastClickedAt = track?.lastClickedAt ?? null;

      emitRealtimeEvent({ type: "lead:updated", lead: { ...dto, generatedHtml: null } });
      const photoCount = (heroImageBase64 ? 1 : 0) + (secondaryImageBase64 ? 1 : 0);
      emitActivityLog({
        stage: 4,
        level: qaReport.passed ? "success" : "warning",
        leadId: dto.id,
        message: `Built AI demo for ${dto.businessName} via ${modelUsed} · QA ${qaReport.score}/100${criticApplied ? " · +2-Pass AI Critic Polished" : ""}${photoCount > 0 ? ` · +${photoCount} Custom AI Photo${photoCount > 1 ? "s" : ""}` : ""}.`,
      });

      updatedLeads.push({ lead: dto, modelUsed });
    }

    emitRealtimeEvent({ type: "stage", stage: null });

    if (parsed.data.leadId && updatedLeads.length === 1) {
      return NextResponse.json({
        success: true,
        lead: updatedLeads[0].lead,
        modelUsed: updatedLeads[0].modelUsed,
      });
    }

    return NextResponse.json({
      success: true,
      count: updatedLeads.length,
      leads: updatedLeads.map((u) => u.lead),
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to analyze and build website";
    emitActivityLog({ stage: 3, level: "error", message: `AI Build error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
