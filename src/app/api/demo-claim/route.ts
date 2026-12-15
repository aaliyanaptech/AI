import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendHotLeadAlertEmail } from "@/lib/alerts";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { getLeadTrackingSummary, recordDirectDemoVisitBySlug } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { syncLeadToSheetsWebhook } from "@/lib/sheets-sync";

export const runtime = "nodejs";
export const maxDuration = 60;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const claimSchema = z.object({
  slug: z.string().min(1),
  contactName: z.string().optional().default(""),
  phone: z.string().optional().default(""),
  note: z.string().optional().default(""),
  packageName: z.string().optional().default(""),
  source: z
    .enum(["demo_bar", "proposal", "voice_receptionist_demo"])
    .optional()
    .default("demo_bar"),
});

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = claimSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid claim payload", details: parsed.error.flatten() },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const { slug, contactName, phone, note, packageName, source } = parsed.data;
    const lead = await prisma.lead.findUnique({ where: { slug } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404, headers: CORS_HEADERS });
    }

    const isProposal = source === "proposal";
    const isVoiceReceptionist = source === "voice_receptionist_demo";
    const summaryText = [
      isProposal && packageName
        ? `Selected Package: ${packageName}`
        : isVoiceReceptionist
          ? "Requested 24/7 AI Voice Receptionist Setup"
          : "Clicked CLAIM THIS WEBSITE on Live Demo",
      contactName.trim() ? `Contact Name: ${contactName.trim()}` : null,
      phone.trim() ? `Phone / Email: ${phone.trim()}` : null,
      note.trim() ? `Notes: ${note.trim()}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    await prisma.emailThread.create({
      data: {
        leadId: lead.id,
        direction: "INBOUND",
        messageType: "CLIENT_REPLY",
        sender: phone.trim() || lead.extractedEmail || lead.businessName,
        recipient: isVoiceReceptionist ? "voice-receptionist-widget" : "demo-claim-widget",
        subject: isProposal
          ? `Proposal Package Selected: ${packageName || lead.businessName}`
          : isVoiceReceptionist
            ? `AI Voice Receptionist Request: ${lead.businessName}`
            : `Claim Website Request: ${lead.businessName}`,
        body: summaryText || "Prospect submitted request on live demo.",
        provider: isProposal
          ? "proposal_page"
          : isVoiceReceptionist
            ? "voice_receptionist"
            : "demo_claim",
        externalMessageId: `claim_${Date.now()}`,
        aiIntent: "BOOKING_CONFIRMED",
      },
    });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        replied: true,
        emailStatus: "MEETING_BOOKED",
        pipelineStage: 8,
        followUpDueAt: null,
        meetingBookedAt: lead.meetingBookedAt ?? new Date(),
        meetingNotes: summaryText.slice(0, 1000),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    // Persist claim engagement cleanly into EmailTracking so click counts survive reloads
    await recordDirectDemoVisitBySlug({
      slug: lead.slug,
      userAgent: req.headers.get("user-agent") || "demo-claim",
    }).catch(() => {});

    const [meta, tSummary] = await Promise.all([
      getLeadContactMetaById(lead.id).catch(() => null),
      getLeadTrackingSummary(lead.id).catch(() => null),
    ]);
    const dto = serializeLead(updated, { includeHtml: false });
    dto.contactName = contactName.trim() || meta?.contactName || null;
    dto.contactTitle = meta?.contactTitle ?? null;
    dto.linkedinUrl = meta?.linkedinUrl ?? null;
    dto.openCount = tSummary?.openCount ?? 0;
    dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
    dto.clickCount = Math.max(1, tSummary?.clickCount ?? 1);
    dto.lastClickedAt = tSummary?.lastClickedAt ?? new Date().toISOString();

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitActivityLog({
      stage: 8,
      level: "success",
      leadId: dto.id,
      message: isProposal
        ? `PROPOSAL SELECTED: ${dto.businessName} approved "${packageName || "Package"}"!`
        : isVoiceReceptionist
          ? `VOICE AI REQUEST: ${dto.businessName} requested 24/7 AI Voice Receptionist setup!`
          : `HOT CLAIM: ${dto.businessName} clicked "Claim This Website" on their live demo!`,
    });

    const appOrigin = resolvePublicOrigin(req);
    await sendHotLeadAlertEmail({
      eventType: isProposal
        ? "PROPOSAL_ACCEPTED"
        : isVoiceReceptionist
          ? "VOICE_RECEPTIONIST_CLAIMED"
          : "DEMO_CLAIMED",
      lead: dto,
      detail: summaryText,
      appOrigin,
    }).catch(() => {});

    const settings = await getEffectiveSettings().catch(() => null);
    if (settings?.sheetsWebhookUrl) {
      await syncLeadToSheetsWebhook({
        webhookUrl: settings.sheetsWebhookUrl,
        event: "DEMO_CLAIMED",
        lead: dto,
        appOrigin,
      });
    }

    // Return ONLY safe public confirmation fields (never leak privateNotes, email threads, or extractedEmail over CORS *)
    return NextResponse.json(
      {
        success: true,
        leadId: dto.id,
        businessName: dto.businessName,
        emailStatus: dto.emailStatus,
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit claim" },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
