import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError, generateSalesAgentReply } from "@/lib/ai-builder";
import { sendHotLeadAlertEmail } from "@/lib/alerts";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { sendTransactionalEmail } from "@/lib/email-sender";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { safeJsonParse, type ReviewSnippet, type WebsiteStatus } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const webhookSchema = z.object({
  leadId: z.string().min(1).optional(),
  fromEmail: z.string().optional(),
  from: z.string().optional(),
  subject: z.string().optional(),
  body: z.string().optional(),
  text: z.string().optional(),
});

function extractBareEmail(raw?: string): string | null {
  if (!raw) return null;
  const angleMatch = raw.match(/<([^>]+)>/);
  const candidate = (angleMatch ? angleMatch[1] : raw).trim().toLowerCase();
  return candidate.includes("@") ? candidate : null;
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json();
    const parsed = webhookSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid webhook payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const inboundText = (parsed.data.body ?? parsed.data.text ?? "").trim();
    if (!inboundText) {
      return NextResponse.json({ error: "Reply message body is required" }, { status: 400 });
    }

    const senderEmail = extractBareEmail(parsed.data.fromEmail ?? parsed.data.from);

    let lead = parsed.data.leadId
      ? await prisma.lead.findUnique({
          where: { id: parsed.data.leadId },
          include: { emails: { orderBy: { createdAt: "asc" } } },
        })
      : null;

    if (!lead && senderEmail) {
      lead = await prisma.lead.findFirst({
        where: { extractedEmail: { equals: senderEmail, mode: "insensitive" } },
        include: { emails: { orderBy: { createdAt: "asc" } } },
        orderBy: { updatedAt: "desc" },
      });
    }

    if (!lead) {
      return NextResponse.json(
        { error: "No matching lead found for leadId or sender email" },
        { status: 404 }
      );
    }

    const settings = await getEffectiveSettings();
    const inboundSubject =
      parsed.data.subject?.trim() || `Re: Custom website preview for ${lead.businessName}`;
    const prospectEmail = senderEmail || lead.extractedEmail;
    if (!prospectEmail) {
      return NextResponse.json(
        { error: "Sender email address could not be determined." },
        { status: 400 }
      );
    }
    const agencyInbox = settings.fromEmail || settings.smtpUser || "inbox@agency.local";

    emitRealtimeEvent({ type: "stage", stage: 7, label: "AI Conversation" });
    emitActivityLog({
      stage: 7,
      level: "info",
      leadId: lead.id,
      message: `Inbound client reply received from ${lead.businessName} (${prospectEmail}). Running AI Sales Agent...`,
    });

    // 1. Store incoming client email
    await prisma.emailThread.create({
      data: {
        leadId: lead.id,
        direction: "INBOUND",
        messageType: "CLIENT_REPLY",
        sender: prospectEmail,
        recipient: agencyInbox,
        subject: inboundSubject,
        body: inboundText,
        provider: "webhook",
      },
    });

    const refreshed = await prisma.lead.findUniqueOrThrow({
      where: { id: lead.id },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });
    const serializedBeforeReply = serializeLead(refreshed, { includeHtml: false });
    emitRealtimeEvent({ type: "lead:updated", lead: serializedBeforeReply });

    const demoUrl = refreshed.demoUrl || "";
    const isExplicitOptOut =
      /\b(unsubscribe|remove me|take me off|stop emailing|do not contact|opt out|no thanks|not interested)\b/i.test(
        `${inboundSubject} ${inboundText}`
      );

    // 2. Live Autonomous AI Sales Agent
    const [meta, tSummary] = await Promise.all([
      getLeadContactMetaById(refreshed.id).catch(() => null),
      getLeadTrackingSummary(refreshed.id).catch(() => null),
    ]);
    const contactName = meta?.contactName || null;

    if (isExplicitOptOut) {
      const unsubLead = await prisma.lead.update({
        where: { id: lead.id },
        data: {
          replied: true,
          emailStatus: "UNSUBSCRIBED",
          unsubscribedAt: new Date(),
          sequencePaused: true,
          followUpDueAt: null,
          draftReplySubject: null,
          draftReplyBody: null,
        },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      });
      const dto = serializeLead(unsubLead, { includeHtml: false });
      dto.contactName = meta?.contactName ?? null;
      dto.contactTitle = meta?.contactTitle ?? null;
      dto.linkedinUrl = meta?.linkedinUrl ?? null;
      dto.openCount = tSummary?.openCount ?? 0;
      dto.clickCount = tSummary?.clickCount ?? 0;
      emitRealtimeEvent({ type: "lead:updated", lead: dto });
      emitRealtimeEvent({ type: "stage", stage: null });
      emitActivityLog({
        stage: 7,
        level: "warning",
        leadId: dto.id,
        message: `${dto.businessName} opted out / not interested — sequence stopped & zero auto-pitch sent.`,
      });
      return NextResponse.json({
        success: true,
        intent: "NOT_INTERESTED",
        meetingBooked: false,
        autoReplied: false,
        lead: dto,
      });
    }

    const agentOutput = await generateSalesAgentReply({
      lead: {
        businessName: refreshed.businessName,
        category: refreshed.category,
        city: refreshed.city,
        address: refreshed.address,
        phone: refreshed.phone,
        rating: refreshed.rating,
        reviewCount: refreshed.reviewCount,
        reviewsSummary: safeJsonParse<ReviewSnippet[]>(refreshed.reviewsSummary, []),
        existingWebsite: refreshed.existingWebsite,
        extractedEmail: prospectEmail,
        contactName,
        businessDescription: refreshed.businessDescription,
        scrapedPageTitle: refreshed.scrapedPageTitle,
        scrapedMetaDescription: refreshed.scrapedMetaDescription,
        websiteStatus: (refreshed.websiteStatus === "NEEDS_REDESIGN"
          ? "NEEDS_REDESIGN"
          : "NO_WEBSITE") as WebsiteStatus,
        offerType: normalizeOfferTrack(refreshed.offerType),
        targetCountry: resolveLeadCountry(refreshed.targetCountry, refreshed.city).code,
      },
      demoUrl,
      conversation: serializedBeforeReply.emails,
      latestClientReply: inboundText,
      latestSubject: inboundSubject,
      settings,
    });

    if (agentOutput.intent === "NOT_INTERESTED") {
      const unsubLead = await prisma.lead.update({
        where: { id: lead.id },
        data: {
          replied: true,
          emailStatus: "UNSUBSCRIBED",
          unsubscribedAt: new Date(),
          sequencePaused: true,
          followUpDueAt: null,
          draftReplySubject: null,
          draftReplyBody: null,
        },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      });
      const dto = serializeLead(unsubLead, { includeHtml: false });
      dto.contactName = meta?.contactName ?? null;
      dto.contactTitle = meta?.contactTitle ?? null;
      dto.linkedinUrl = meta?.linkedinUrl ?? null;
      dto.openCount = tSummary?.openCount ?? 0;
      dto.clickCount = tSummary?.clickCount ?? 0;
      emitRealtimeEvent({ type: "lead:updated", lead: dto });
      emitRealtimeEvent({ type: "stage", stage: null });
      emitActivityLog({
        stage: 7,
        level: "warning",
        leadId: dto.id,
        message: `${dto.businessName} replied NOT_INTERESTED — sequence stopped & zero follow-up pitch sent.`,
      });
      return NextResponse.json({
        success: true,
        intent: "NOT_INTERESTED",
        meetingBooked: false,
        autoReplied: false,
        lead: dto,
      });
    }

    // 3. Deliver live AI response email (only for genuinely interested/question/booking replies)
    const delivery = await sendTransactionalEmail({
      to: prospectEmail,
      subject: agentOutput.replySubject,
      text: agentOutput.replyBody,
      settings,
    });

    await prisma.emailThread.create({
      data: {
        leadId: lead.id,
        direction: "OUTBOUND",
        messageType: "AI_AGENT_REPLY",
        sender: delivery.sender,
        recipient: prospectEmail,
        subject: agentOutput.replySubject,
        body: agentOutput.replyBody,
        provider: delivery.provider,
        externalMessageId: delivery.externalMessageId,
        aiIntent: agentOutput.intent,
      },
    });

    const isMeetingBooked = agentOutput.intent === "BOOKING_CONFIRMED";

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        replied: true,
        emailStatus: isMeetingBooked ? "MEETING_BOOKED" : "REPLIED",
        pipelineStage: isMeetingBooked ? 8 : Math.max(refreshed.pipelineStage, 7),
        followUpDueAt: null,
        ...(isMeetingBooked
          ? {
              meetingBookedAt: new Date(),
              meetingNotes:
                agentOutput.meetingNotes ?? "Meeting confirmed via Autonomous AI Sales Agent",
            }
          : {}),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const dto = serializeLead(updated, { includeHtml: false });
    dto.contactName = meta?.contactName ?? null;
    dto.contactTitle = meta?.contactTitle ?? null;
    dto.linkedinUrl = meta?.linkedinUrl ?? null;
    dto.openCount = tSummary?.openCount ?? 0;
    dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
    dto.clickCount = tSummary?.clickCount ?? 0;
    dto.lastClickedAt = tSummary?.lastClickedAt ?? null;
    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitRealtimeEvent({ type: "stage", stage: null });
    emitActivityLog({
      stage: isMeetingBooked ? 8 : 7,
      level: "success",
      leadId: dto.id,
      message: isMeetingBooked
        ? `MEETING BOOKED autonomously with ${dto.businessName}!`
        : `AI Sales Agent replied to ${dto.businessName} (${agentOutput.intent}) via ${delivery.provider}.`,
    });

    await sendHotLeadAlertEmail({
      eventType: "CLIENT_REPLIED",
      lead: dto,
      detail: `Subject: ${inboundSubject}\n\n${inboundText.slice(0, 600)}`,
      appOrigin: resolvePublicOrigin(req),
      settings,
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      intent: agentOutput.intent,
      meetingBooked: isMeetingBooked,
      provider: delivery.provider,
      lead: dto,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to process email reply webhook";
    emitActivityLog({ stage: 7, level: "error", message: `Inbound webhook error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
