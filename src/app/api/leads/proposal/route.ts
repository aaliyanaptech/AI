import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError, generateLeadProposal } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import {
  safeJsonParse,
  type AiWebsiteAudit,
  type LeadProposal,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  leadId: z.string().min(1),
  regenerate: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "leadId is required", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.findUnique({
      where: { id: parsed.data.leadId },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const origin = resolvePublicOrigin(req);
    const proposalUrl = `${origin.replace(/\/$/, "")}/proposal/${encodeURIComponent(lead.slug)}`;

    const [meta, tSummary] = await Promise.all([
      getLeadContactMetaById(lead.id).catch(() => null),
      getLeadTrackingSummary(lead.id).catch(() => null),
    ]);

    const existingProposal = safeJsonParse<LeadProposal | null>(lead.proposalJson, null);
    if (existingProposal && !parsed.data.regenerate) {
      const dto = serializeLead(lead, { includeHtml: false });
      dto.contactName = meta?.contactName ?? null;
      dto.contactTitle = meta?.contactTitle ?? null;
      dto.linkedinUrl = meta?.linkedinUrl ?? null;
      dto.openCount = tSummary?.openCount ?? 0;
      dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
      dto.clickCount = tSummary?.clickCount ?? 0;
      dto.lastClickedAt = tSummary?.lastClickedAt ?? null;
      return NextResponse.json({
        success: true,
        proposal: existingProposal,
        proposalUrl,
        lead: dto,
      });
    }

    const settings = await getEffectiveSettings();

    const proposal = await generateLeadProposal({
      lead: {
        businessName: lead.businessName,
        category: lead.category,
        city: lead.city,
        address: lead.address,
        phone: lead.phone,
        rating: lead.rating,
        reviewCount: lead.reviewCount,
        reviewsSummary: safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []),
        existingWebsite: lead.existingWebsite,
        extractedEmail: lead.extractedEmail,
        contactName: meta?.contactName ?? null,
        businessDescription: lead.businessDescription,
        scrapedPageTitle: lead.scrapedPageTitle,
        scrapedMetaDescription: lead.scrapedMetaDescription,
        websitePainPoints: safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null),
        websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
          ? "NEEDS_REDESIGN"
          : "NO_WEBSITE") as WebsiteStatus,
        offerType: normalizeOfferTrack(lead.offerType),
        targetCountry: resolveLeadCountry(lead.targetCountry, lead.city).code,
      },
      demoUrl: lead.demoUrl,
      audit: safeJsonParse<AiWebsiteAudit | null>(lead.aiAuditSummary, null),
      settings,
    });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: { proposalJson: JSON.stringify(proposal) },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const dto = serializeLead(updated, { includeHtml: false });
    dto.contactName = meta?.contactName ?? null;
    dto.contactTitle = meta?.contactTitle ?? null;
    dto.linkedinUrl = meta?.linkedinUrl ?? null;
    dto.openCount = tSummary?.openCount ?? 0;
    dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
    dto.clickCount = tSummary?.clickCount ?? 0;
    dto.lastClickedAt = tSummary?.lastClickedAt ?? null;

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitActivityLog({
      stage: 7,
      level: "success",
      leadId: dto.id,
      message: `Generated custom pricing proposal for ${dto.businessName} (/proposal/${dto.slug}).`,
    });

    return NextResponse.json({
      success: true,
      proposal,
      proposalUrl,
      lead: dto,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate proposal";
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
