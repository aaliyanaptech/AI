import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { sendTransactionalEmail } from "@/lib/email-sender";
import { createEmailTrackingRecord, getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  leadId: z.string().min(1),
  subject: z.string().trim().min(1, "Subject is required").max(200),
  body: z.string().trim().min(2, "Reply message cannot be empty").max(10000),
  markMeetingBooked: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reply payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { leadId, subject, body, markMeetingBooked } = parsed.data;
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    if (!lead || !lead.extractedEmail) {
      return NextResponse.json(
        { error: "Lead or recipient email address not found" },
        { status: 404 }
      );
    }

    if (lead.emailStatus === "UNSUBSCRIBED") {
      return NextResponse.json(
        { error: "This prospect unsubscribed / opted out. Remove opt-out status before emailing." },
        { status: 409 }
      );
    }

    const settings = await getEffectiveSettings();
    const lastInbound = [...lead.emails].reverse().find((e) => e.direction === "INBOUND");
    const lastAny = lead.emails[lead.emails.length - 1];
    const hasInboundReply = Boolean(lastInbound) || lead.replied || lead.emailStatus === "REPLIED";
    const references = lead.emails
      .map((e) => e.externalMessageId)
      .filter((id): id is string => Boolean(id));

    const trackingLinks = lead.demoUrl
      ? await createEmailTrackingRecord({
          leadId: lead.id,
          recipient: lead.extractedEmail,
          targetUrl: lead.demoUrl,
          publicOrigin: resolvePublicOrigin(req),
        }).catch(() => null)
      : null;

    // Warm replies / manual messages bypass the daily cold-outreach cap
    const delivery = await sendTransactionalEmail({
      to: lead.extractedEmail,
      subject,
      text: body,
      settings,
      inReplyTo: (lastInbound?.externalMessageId || lastAny?.externalMessageId) ?? undefined,
      references,
      ignoreDailyLimit: true,
      plainTextOnly: !hasInboundReply && settings.plainTextColdMode,
      tracking:
        trackingLinks && lead.demoUrl
          ? {
              openPixelUrl: trackingLinks.openPixelUrl,
              clickTrackUrl: trackingLinks.clickTrackUrl,
              trackedTargetUrl: lead.demoUrl,
            }
          : undefined,
    });

    await prisma.emailThread.create({
      data: {
        leadId: lead.id,
        direction: "OUTBOUND",
        messageType: hasInboundReply || Boolean(lead.draftReplyBody) ? "AI_AGENT_REPLY" : "MANUAL_EMAIL",
        sender: delivery.sender,
        recipient: lead.extractedEmail,
        subject,
        body,
        provider: delivery.provider,
        externalMessageId: delivery.externalMessageId,
      },
    });

    const nextEmailStatus = markMeetingBooked
      ? "MEETING_BOOKED"
      : lead.emailStatus === "NOT_SENT"
        ? "EMAILED"
        : lead.emailStatus;

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        replied: hasInboundReply || markMeetingBooked,
        emailStatus: nextEmailStatus,
        pipelineStage: markMeetingBooked
          ? 8
          : Math.max(lead.pipelineStage, hasInboundReply ? 7 : 6),
        ...(hasInboundReply || markMeetingBooked ? { followUpDueAt: null } : {}),
        ...(lead.emailStatus === "NOT_SENT" && !markMeetingBooked
          ? { sequenceStep: Math.max(lead.sequenceStep, 1) }
          : {}),
        draftReplySubject: null,
        draftReplyBody: null,
        ...(markMeetingBooked
          ? {
              meetingBookedAt: lead.meetingBookedAt ?? new Date(),
              meetingNotes: lead.meetingNotes || "Confirmed during direct reply",
            }
          : {}),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const [meta, tSummary] = await Promise.all([
      getLeadContactMetaById(lead.id).catch(() => null),
      getLeadTrackingSummary(lead.id).catch(() => null),
    ]);

    const dto = serializeLead(updated, { includeHtml: false });
    dto.contactName = meta?.contactName ?? null;
    dto.contactTitle = meta?.contactTitle ?? null;
    dto.linkedinUrl = meta?.linkedinUrl ?? null;
    dto.openCount = tSummary?.openCount ?? 0;
    dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
    dto.clickCount = tSummary?.clickCount ?? 0;
    dto.lastClickedAt = tSummary?.lastClickedAt ?? null;

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitActivityLog({
      stage: hasInboundReply || markMeetingBooked ? 7 : 6,
      level: "success",
      leadId: dto.id,
      message: `Sent ${hasInboundReply ? "approved reply" : "manual email"} to ${dto.businessName} (${lead.extractedEmail}) via ${delivery.accountLabel || delivery.provider}.`,
    });

    return NextResponse.json({ success: true, provider: delivery.provider, lead: dto });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send reply";
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
