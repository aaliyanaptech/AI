import { notFound } from "next/navigation";
import CompareAuditClient from "@/components/CompareAuditClient";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";
import {
  safeJsonParse,
  type AiWebsiteAudit,
  type DemoQaReport,
  type WebsitePainPointAudit,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CompareAuditPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const cleanSlug = decodeURIComponent(slug || "").trim();
  if (!cleanSlug) notFound();

  const [lead, settings] = await Promise.all([
    prisma.lead.findUnique({
      where: { slug: cleanSlug },
      select: {
        slug: true,
        businessName: true,
        category: true,
        city: true,
        existingWebsite: true,
        rating: true,
        reviewCount: true,
        demoUrl: true,
        websitePainPoints: true,
        aiAuditSummary: true,
        demoQaJson: true,
        generatedHtml: true,
      },
    }),
    getEffectiveSettings(),
  ]);

  if (!lead) notFound();

  return (
    <CompareAuditClient
      slug={lead.slug}
      businessName={lead.businessName}
      category={lead.category}
      city={lead.city}
      existingWebsite={lead.existingWebsite}
      rating={lead.rating}
      reviewCount={lead.reviewCount}
      agencyName={settings.agencyName}
      bookingLink={settings.calendarBookingLink}
      demoUrl={lead.demoUrl || `/demo/${encodeURIComponent(lead.slug)}`}
      hasGeneratedHtml={Boolean(lead.generatedHtml && lead.generatedHtml.length > 0)}
      painAudit={safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null)}
      aiAudit={safeJsonParse<AiWebsiteAudit | null>(lead.aiAuditSummary, null)}
      demoQa={safeJsonParse<DemoQaReport | null>(lead.demoQaJson, null)}
    />
  );
}
