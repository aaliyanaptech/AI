import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { applyPromptEditToDemoHtml } from "@/lib/demo-critic";
import { runDemoHtmlQa } from "@/lib/demo-qa";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { resolveLeadCountry } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 45;

const editDemoSchema = z.object({
  leadId: z.string().min(1),
  instruction: z.string().trim().min(3, "Describe the change you want to apply").max(600),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = editDemoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid edit instruction" },
        { status: 400 }
      );
    }

    const { leadId, instruction } = parsed.data;
    const [lead, settings] = await Promise.all([
      prisma.lead.findUnique({ where: { id: leadId } }),
      getEffectiveSettings(),
    ]);

    if (!lead || !lead.generatedHtml) {
      return NextResponse.json(
        { error: "Build the AI website first before editing with a prompt." },
        { status: 400 }
      );
    }

    const country = resolveLeadCountry(lead.targetCountry, lead.city);
    const result = await applyPromptEditToDemoHtml({
      html: lead.generatedHtml,
      instruction,
      businessName: lead.businessName,
      category: lead.category,
      city: lead.city,
      currencySymbol: country.currencySymbol,
      settings,
    });

    const qaReport = runDemoHtmlQa({
      html: result.html,
      businessName: lead.businessName,
    });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        generatedHtml: result.html,
        demoQaJson: JSON.stringify(qaReport),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const [meta, track] = await Promise.all([
      getLeadContactMetaById(lead.id).catch(() => null),
      getLeadTrackingSummary(lead.id).catch(() => null),
    ]);
    const dto = serializeLead(updated, {
      includeHtml: true,
      hasHeroImage: Boolean(updated.heroImageBase64),
      hasSecondaryImage: Boolean(updated.secondaryImageBase64),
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
      level: "success",
      leadId: dto.id,
      message: `Live Prompt Edit applied to ${dto.businessName}: ${result.summary} (QA ${qaReport.score}/100)`,
    });

    return NextResponse.json({
      success: true,
      summary: result.summary,
      modelUsed: result.modelUsed,
      lead: dto,
    });
  } catch (err) {
    console.error("POST /api/leads/edit-demo error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not apply live prompt edit" },
      { status: 500 }
    );
  }
}
