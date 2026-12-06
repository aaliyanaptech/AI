import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ProposalClient } from "@/components/ProposalClient";
import { generateLeadProposal } from "@/lib/ai-builder";
import { prisma } from "@/lib/prisma";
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

  const settings = await getEffectiveSettings();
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
        businessDescription: lead.businessDescription,
        scrapedPageTitle: lead.scrapedPageTitle,
        scrapedMetaDescription: lead.scrapedMetaDescription,
        websitePainPoints: safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null),
        websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
          ? "NEEDS_REDESIGN"
          : "NO_WEBSITE") as WebsiteStatus,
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

  // Ensure demo link stays valid whether external Vercel demo or internal /preview
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const proto = hdrs.get("x-forwarded-proto") || "https";
  const fallbackDemoUrl = host ? `${proto}://${host}/preview/${lead.slug}` : `/preview/${lead.slug}`;

  return (
    <ProposalClient
      slug={lead.slug}
      businessName={lead.businessName}
      category={lead.category}
      city={lead.city}
      agencyName={settings.agencyName}
      demoUrl={lead.demoUrl || fallbackDemoUrl}
      calendarBookingLink={settings.calendarBookingLink}
      proposal={proposal}
    />
  );
}
