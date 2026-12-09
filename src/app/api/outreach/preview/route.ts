import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError, generateColdOutreachEmail } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";
import {
  safeJsonParse,
  type AiWebsiteAudit,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 45;

const previewSchema = z.object({
  leadId: z.string().min(1),
});

/**
 * Generates a live preview of Email #1 (subject + body) WITHOUT sending it,
 * so the user can inspect and optionally edit the copy before dispatching live outreach.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = previewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "leadId is required" }, { status: 400 });
    }

    const lead = await prisma.lead.findUnique({ where: { id: parsed.data.leadId } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    if (!lead.extractedEmail) {
      return NextResponse.json(
        { error: "Add a verified email address in Inspect before previewing outreach." },
        { status: 400 }
      );
    }
    if (!lead.demoUrl) {
      return NextResponse.json(
        { error: "Publish the live demo preview first before previewing outreach." },
        { status: 400 }
      );
    }

    const [settings, contactMeta] = await Promise.all([
      getEffectiveSettings(),
      getLeadContactMetaById(lead.id).catch(() => null),
    ]);

    const audit = safeJsonParse<AiWebsiteAudit | null>(lead.aiAuditSummary, null);
    const reviews = safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []);
    const painPoints = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);

    const draft = await generateColdOutreachEmail({
      lead: {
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
        contactName: contactMeta?.contactName ?? null,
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
      demoUrl: lead.demoUrl,
      audit,
      settings,
    });

    return NextResponse.json({
      success: true,
      to: lead.extractedEmail,
      subject: draft.subject,
      body: draft.body,
      plainTextColdMode: settings.plainTextColdMode,
      outreachStyle: settings.outreachStyle,
      emailAngle: settings.emailAngle,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to draft email preview";
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
