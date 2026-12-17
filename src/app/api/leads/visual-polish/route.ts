import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { runGeminiVisionVisualCritic } from "@/lib/demo-critic";
import { runDemoHtmlQa } from "@/lib/demo-qa";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { safeJsonParse, type ClientBrandDna } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

const visualPolishSchema = z.object({
  leadId: z.string().min(1),
  desktopScreenshotBase64: z.string().max(1_800_000).optional().nullable(),
  mobileScreenshotBase64: z.string().max(1_200_000).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = visualPolishSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid visual polish payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { leadId, desktopScreenshotBase64, mobileScreenshotBase64 } = parsed.data;
    const [lead, settings] = await Promise.all([
      prisma.lead.findUnique({ where: { id: leadId } }),
      getEffectiveSettings(),
    ]);

    if (!lead || !lead.generatedHtml) {
      return NextResponse.json(
        { error: "Build the AI demo first before running Visual Critic Polish." },
        { status: 400 }
      );
    }

    const hasScreenshots = Boolean(desktopScreenshotBase64 || mobileScreenshotBase64);
    emitActivityLog({
      stage: 4,
      level: "info",
      leadId: lead.id,
      message: hasScreenshots
        ? `Running Gemini Vision Visual Critic on live Desktop + Mobile screenshots for ${lead.businessName}...`
        : `Running AI Design Critic polish pass for ${lead.businessName}...`,
    });

    const brandDna = safeJsonParse<ClientBrandDna | null>(lead.brandDnaJson, null);
    const result = await runGeminiVisionVisualCritic({
      html: lead.generatedHtml,
      desktopScreenshotBase64,
      mobileScreenshotBase64,
      businessName: lead.businessName,
      category: lead.category,
      city: lead.city,
      brandDna,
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
      message: `${hasScreenshots ? "Visual Vision Critic" : "AI Design Critic"} upgraded ${dto.businessName} (${result.modelUsed}) · QA ${qaReport.score}/100: ${result.critiqueNotes[0] || "Polished layout & contrast."}`,
    });

    return NextResponse.json({
      success: true,
      usedVisionScreenshots: hasScreenshots,
      critiqueNotes: result.critiqueNotes,
      modelUsed: result.modelUsed,
      lead: dto,
    });
  } catch (err) {
    console.error("POST /api/leads/visual-polish error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Visual polish failed" },
      { status: 500 }
    );
  }
}
