import { notFound } from "next/navigation";
import PitchWalkthroughClient from "@/components/PitchWalkthroughClient";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";
import { safeJsonParse, type WebsitePainPointAudit } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PitchWalkthroughPage(props: {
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
        demoUrl: true,
        pitchScript: true,
        websitePainPoints: true,
        generatedHtml: true,
        pitchAudioBase64: true,
      },
    }),
    getEffectiveSettings(),
  ]);

  if (!lead) notFound();

  const painAudit = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);
  const fallbackScript = `Hey ${lead.businessName} team, quick 25-second walkthrough from ${settings.agencyName}. We noticed a big opportunity to help ${lead.businessName} capture more ${lead.category.toLowerCase()} inquiries in ${lead.city}, so we went ahead and built this working custom preview for you. Explore the live interactive site right beside this player — if you like it, tap Claim or reply and we'll tailor it for your team in 48 hours.`;

  return (
    <PitchWalkthroughClient
      slug={lead.slug}
      businessName={lead.businessName}
      category={lead.category}
      city={lead.city}
      agencyName={settings.agencyName}
      bookingLink={settings.calendarBookingLink}
      demoUrl={lead.demoUrl || `/demo/${encodeURIComponent(lead.slug)}`}
      hasGeneratedHtml={Boolean(lead.generatedHtml && lead.generatedHtml.length > 0)}
      hasPitchAudio={Boolean(lead.pitchAudioBase64 && lead.pitchAudioBase64.length > 0)}
      pitchScript={lead.pitchScript || fallbackScript}
      painPoints={painAudit?.hooks ?? []}
    />
  );
}
