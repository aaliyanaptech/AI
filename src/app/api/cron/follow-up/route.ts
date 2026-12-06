import { NextRequest, NextResponse } from "next/server";
import { ConfigurationError, generateFollowUpEmail } from "@/lib/ai-builder";
import { getLeadContactName } from "@/lib/contact-name";
import { sendTransactionalEmail } from "@/lib/email-sender";
import { createEmailTrackingRecord } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { safeJsonParse, type ReviewSnippet, type WebsiteStatus } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function isAuthorizedCron(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return true;
  const authHeader = req.headers.get("authorization") ?? "";
  return authHeader === `Bearer ${cronSecret}`;
}

async function runFollowUpSweep(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }

  const now = new Date();
  const settings = await getEffectiveSettings();

  emitRealtimeEvent({ type: "stage", stage: 8, label: "Auto Follow-Up" });

  const dueLeads = await prisma.lead.findMany({
    where: {
      emailStatus: "EMAILED",
      replied: false,
      followUpDueAt: {
        lte: now,
      },
    },
    orderBy: { followUpDueAt: "asc" },
  });

  if (dueLeads.length === 0) {
    emitRealtimeEvent({ type: "stage", stage: null });
    emitActivityLog({
      stage: 8,
      level: "info",
      message: "24h Follow-Up Cron ran: 0 leads currently past their 24-hour follow-up window.",
    });
    return NextResponse.json({
      success: true,
      checkedAt: now.toISOString(),
      processedCount: 0,
      results: [],
    });
  }

  const results: Array<{
    leadId: string;
    businessName: string;
    recipient: string;
    provider: string;
    status: "sent" | "skipped";
  }> = [];

  for (const lead of dueLeads) {
    if (!lead.extractedEmail || !lead.demoUrl) {
      results.push({
        leadId: lead.id,
        businessName: lead.businessName,
        recipient: lead.extractedEmail ?? "",
        provider: "none",
        status: "skipped",
      });
      continue;
    }

    const contactName = await getLeadContactName(lead.id).catch(() => null);
    const draft = await generateFollowUpEmail({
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
        contactName,
        businessDescription: lead.businessDescription,
        scrapedPageTitle: lead.scrapedPageTitle,
        scrapedMetaDescription: lead.scrapedMetaDescription,
        websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
          ? "NEEDS_REDESIGN"
          : "NO_WEBSITE") as WebsiteStatus,
      },
      demoUrl: lead.demoUrl,
      settings,
    });

    const trackingLinks = await createEmailTrackingRecord({
      leadId: lead.id,
      recipient: lead.extractedEmail,
      targetUrl: lead.demoUrl,
      publicOrigin: resolvePublicOrigin(req),
    }).catch(() => null);

    const delivery = await sendTransactionalEmail({
      to: lead.extractedEmail,
      subject: draft.subject,
      text: draft.body,
      settings,
      tracking: trackingLinks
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
        messageType: "FOLLOW_UP",
        sender: delivery.sender,
        recipient: lead.extractedEmail,
        subject: draft.subject,
        body: draft.body,
        provider: delivery.provider,
        externalMessageId: delivery.externalMessageId,
      },
    });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        emailStatus: "FOLLOW_UP_SENT",
        followUpSentAt: now,
        pipelineStage: Math.max(lead.pipelineStage, 8),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const dto = serializeLead(updated);
    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitActivityLog({
      stage: 8,
      level: "success",
      leadId: dto.id,
      message: `Sent 24h auto follow-up to ${dto.businessName} (${lead.extractedEmail}) via ${delivery.provider}.`,
    });

    results.push({
      leadId: lead.id,
      businessName: lead.businessName,
      recipient: lead.extractedEmail,
      provider: delivery.provider,
      status: "sent",
    });
  }

  emitRealtimeEvent({ type: "stage", stage: null });

  return NextResponse.json({
    success: true,
    checkedAt: now.toISOString(),
    processedCount: results.filter((r) => r.status === "sent").length,
    results,
  });
}

export async function GET(req: NextRequest) {
  try {
    return await runFollowUpSweep(req);
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Follow-up cron failed";
    emitActivityLog({ stage: 8, level: "error", message: `Follow-up cron error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    return await runFollowUpSweep(req);
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Follow-up cron failed";
    emitActivityLog({ stage: 8, level: "error", message: `Follow-up cron error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
