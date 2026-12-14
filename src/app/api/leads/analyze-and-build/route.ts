import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeAndBuildWebsite, ConfigurationError } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { runDemoHtmlQa } from "@/lib/demo-qa";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { generateNicheHeroImage, injectHeroImageIntoDemoHtml } from "@/lib/gemini-media";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import {
  safeJsonParse,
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
      emitRealtimeEvent({ type: "stage", stage: 3, label: "AI Analysis" });
      emitActivityLog({
        stage: 3,
        level: "info",
        leadId: lead.id,
        message: `Running live AI audit & website generation for ${lead.businessName}...`,
      });

      const reviews = safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []);
      const painPoints = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);
      const offerTrack = normalizeOfferTrack(lead.offerType);
      const shouldGenImage = Boolean(settings.enableDemoAiImages && settings.geminiApiKey.trim());

      // Generate bespoke niche AI hero image IN PARALLEL with HTML build so it adds 0s latency
      const [buildResult, heroImgSettled] = await Promise.all([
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
            websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
              ? "NEEDS_REDESIGN"
              : "NO_WEBSITE") as WebsiteStatus,
            offerType: offerTrack,
            targetCountry: resolveLeadCountry(lead.targetCountry, lead.city).code,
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
      ]);

      const { audit, modelUsed } = buildResult;
      let finalHtml = buildResult.html;
      let heroImageBase64: string | null = null;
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

      // Automated Structural & Visual QA check before demo goes out
      const qaReport = runDemoHtmlQa({
        html: finalHtml,
        businessName: lead.businessName,
      });

      emitRealtimeEvent({ type: "stage", stage: 4, label: "Build Website" });

      const updated = await prisma.lead.update({
        where: { id: lead.id },
        data: {
          aiAuditSummary: JSON.stringify(audit),
          generatedHtml: finalHtml,
          demoQaJson: JSON.stringify(qaReport),
          ...(heroImageBase64 ? { heroImageBase64 } : {}),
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
      emitActivityLog({
        stage: 4,
        level: qaReport.passed ? "success" : "warning",
        leadId: dto.id,
        message: `Built AI demo for ${dto.businessName} via ${modelUsed} · QA ${qaReport.score}/100 (${qaReport.passed ? "PASS" : "CHECK WARNINGS"})${heroImageBase64 ? " · +Custom AI Hero Image" : ""}.`,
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
