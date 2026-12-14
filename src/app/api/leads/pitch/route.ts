import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { generatePersonalizedPitchMedia } from "@/lib/gemini-media";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { normalizeOfferTrack } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { safeJsonParse, type WebsitePainPointAudit } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 45;

const pitchSchema = z.object({
  leadId: z.string().min(1),
  regenerate: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = pitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "leadId is required" }, { status: 400 });
    }

    const [lead, settings, contactMeta] = await Promise.all([
      prisma.lead.findUnique({
        where: { id: parsed.data.leadId },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      }),
      getEffectiveSettings(),
      getLeadContactMetaById(parsed.data.leadId).catch(() => null),
    ]);

    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const origin = resolvePublicOrigin(req).replace(/\/$/, "");
    const pitchUrl = `${origin}/pitch/${encodeURIComponent(lead.slug)}`;

    if (!parsed.data.regenerate && lead.pitchScript && (lead.pitchAudioBase64 || !settings.geminiApiKey.trim())) {
      const dto = serializeLead(lead, {
        includeHtml: false,
        hasGeneratedHtml: Boolean(lead.generatedHtml || lead.demoUrl),
        hasHeroImage: Boolean(lead.heroImageBase64),
        hasPitchAudio: Boolean(lead.pitchAudioBase64),
      });
      return NextResponse.json({
        success: true,
        pitchUrl,
        script: lead.pitchScript,
        hasAudio: Boolean(lead.pitchAudioBase64),
        lead: dto,
      });
    }

    const painAudit = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);
    const result = await generatePersonalizedPitchMedia({
      businessName: lead.businessName,
      category: lead.category,
      city: lead.city,
      contactName: contactMeta?.contactName ?? null,
      offerType: normalizeOfferTrack(lead.offerType),
      painPoints: painAudit?.hooks ?? [],
      agencyName: settings.agencyName,
      settings,
    });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        pitchScript: result.script,
        ...(result.audioBase64 ? { pitchAudioBase64: result.audioBase64 } : {}),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const dto = serializeLead(updated, {
      includeHtml: false,
      hasGeneratedHtml: Boolean(updated.generatedHtml || updated.demoUrl),
      hasHeroImage: Boolean(updated.heroImageBase64),
      hasPitchAudio: Boolean(updated.pitchAudioBase64),
    });
    if (contactMeta) {
      dto.contactName = contactMeta.contactName || null;
      dto.contactTitle = contactMeta.contactTitle || null;
      dto.linkedinUrl = contactMeta.linkedinUrl || null;
    }

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitActivityLog({
      stage: 5,
      level: "success",
      leadId: dto.id,
      message: `Created 25s personalized AI walkthrough pitch for ${dto.businessName}${result.audioBase64 ? ` (Gemini TTS: ${result.ttsModel})` : " (Browser voice mode)"}.`,
    });

    return NextResponse.json({
      success: true,
      pitchUrl,
      script: result.script,
      hasAudio: Boolean(result.audioBase64),
      ttsModel: result.ttsModel,
      lead: dto,
    });
  } catch (err) {
    console.error("POST /api/leads/pitch error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate AI pitch" },
      { status: 500 }
    );
  }
}
