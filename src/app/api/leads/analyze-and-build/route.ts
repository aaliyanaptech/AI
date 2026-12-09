import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeAndBuildWebsite, ConfigurationError } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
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
      const { audit, html, modelUsed } = await analyzeAndBuildWebsite(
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
          offerType: normalizeOfferTrack(lead.offerType),
          targetCountry: resolveLeadCountry(lead.targetCountry, lead.city).code,
        },
        settings
      );

      emitRealtimeEvent({ type: "stage", stage: 4, label: "Build Website" });

      const updated = await prisma.lead.update({
        where: { id: lead.id },
        data: {
          aiAuditSummary: JSON.stringify(audit),
          generatedHtml: html,
          proposalJson: null, // Invalidate stale proposal so next view reflects fresh audit & offer track
          pipelineStage: Math.max(lead.pipelineStage, 4),
        },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      });

      const [meta, track] = await Promise.all([
        getLeadContactMetaById(lead.id).catch(() => null),
        getLeadTrackingSummary(lead.id).catch(() => null),
      ]);
      const dto = serializeLead(updated, { includeHtml: true });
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
        level: "success",
        leadId: dto.id,
        message: `Built AI website for ${dto.businessName} using ${modelUsed} (Audit score ${audit.opportunityScore}/100).`,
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
