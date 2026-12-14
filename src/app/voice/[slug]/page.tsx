import { notFound } from "next/navigation";
import VoiceReceptionistClient from "@/components/VoiceReceptionistClient";
import { prisma } from "@/lib/prisma";
import { getEffectiveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function VoiceReceptionistPage(props: {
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
        phone: true,
        demoUrl: true,
      },
    }),
    getEffectiveSettings(),
  ]);

  if (!lead) notFound();

  return (
    <VoiceReceptionistClient
      slug={lead.slug}
      businessName={lead.businessName}
      category={lead.category}
      city={lead.city}
      phone={lead.phone}
      agencyName={settings.agencyName}
      bookingLink={settings.calendarBookingLink}
      demoUrl={lead.demoUrl || `/demo/${encodeURIComponent(lead.slug)}`}
    />
  );
}
