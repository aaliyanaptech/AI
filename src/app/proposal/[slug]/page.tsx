import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ProposalClient } from "@/components/ProposalClient";
import { generateLeadProposal } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { sanitizeHttpHref } from "@/lib/security";
import { getEffectiveSettings } from "@/lib/settings";
import {
  safeJsonParse,
  type AiWebsiteAudit,
  type LeadProposal,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ProposalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const lead = await prisma.lead.findUnique({ where: { slug } });
  if (!lead) {
    notFound();
  }

  const [settings, contactMeta] = await Promise.all([
    getEffectiveSettings(),
    getLeadContactMetaById(lead.id).catch(() => null),
  ]);
  const offerTrack = normalizeOfferTrack(lead.offerType);
  const country = resolveLeadCountry(lead.targetCountry, lead.city);

  let proposal = safeJsonParse<LeadProposal | null>(lead.proposalJson, null);

  if (!proposal) {
    proposal = await generateLeadProposal({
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
        contactName: contactMeta?.contactName || null,
        businessDescription: lead.businessDescription,
        scrapedPageTitle: lead.scrapedPageTitle,
        scrapedMetaDescription: lead.scrapedMetaDescription,
        websitePainPoints: safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null),
        websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
          ? "NEEDS_REDESIGN"
          : "NO_WEBSITE") as WebsiteStatus,
        offerType: offerTrack,
        targetCountry: country.code,
      },
      demoUrl: lead.demoUrl,
      audit: safeJsonParse<AiWebsiteAudit | null>(lead.aiAuditSummary, null),
      settings,
    });

    await prisma.lead
      .update({
        where: { id: lead.id },
        data: { proposalJson: JSON.stringify(proposal) },
      })
      .catch(() => {});
  }

  // Ensure demo link stays valid only when HTML or live demoUrl actually exists
  const hdrs = await headers();
  const host = (hdrs.get("x-forwarded-host") || hdrs.get("host") || "").split(",")[0]?.trim() || "";
  const rawProto = (hdrs.get("x-forwarded-proto") || "https").split(",")[0]?.trim().toLowerCase();
  const proto = rawProto === "http" || rawProto === "https" ? rawProto : "https";
  const validHost = /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host) ? host : "";
  const encodedSlug = encodeURIComponent(lead.slug);
  const fallbackDemoUrl = lead.generatedHtml
    ? validHost
      ? `${proto}://${validHost}/demo/${encodedSlug}`
      : `/demo/${encodedSlug}`
    : "";

  const safeDemoUrl = lead.demoUrl ? (sanitizeHttpHref(lead.demoUrl) ?? fallbackDemoUrl) : fallbackDemoUrl;
  const safeBookingUrl = sanitizeHttpHref(settings.calendarBookingLink) ?? "";

  return (
    <ProposalClient
      slug={lead.slug}
      businessName={lead.businessName}
      category={lead.category}
      city={lead.city}
      offerType={offerTrack}
      agencyName={settings.agencyName}
      demoUrl={safeDemoUrl}
      calendarBookingLink={safeBookingUrl}
      proposal={proposal}
    />
  );
}
