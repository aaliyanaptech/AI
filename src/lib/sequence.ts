import { ConfigurationError, generateSequenceFollowUpEmail } from "./ai-builder";
import { getLeadContactMetaById } from "./contact-name";
import { verifyEmailMxDeliverability } from "./deliverability";
import { sendTransactionalEmail } from "./email-sender";
import { createEmailTrackingRecord, getLeadTrackingSummary } from "./email-tracking";
import { syncAllImapReplies } from "./imap-reply-sync";
import { serializeLead } from "./lead-serializer";
import { normalizeOfferTrack, resolveLeadCountry } from "./offer-country";
import { prisma } from "./prisma";
import { emitActivityLog, emitRealtimeEvent } from "./realtime";
import type { EffectiveSettings } from "./settings";
import { getLeadLocalTimeInfo } from "./timezone";
import {
  safeJsonParse,
  type LeadDTO,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "./types";

// Day 0 (Step 1) -> +3d (Step 2) -> +3d (Step 3) -> +4d (Step 4) = 10-day sequence
export const NEXT_STEP_DELAY_DAYS: Record<number, number> = {
  1: 3,
  2: 3,
  3: 4,
};

export interface SequenceStepResult {
  sent: boolean;
  skipped?: boolean;
  reason?: string;
  step: number;
  provider?: string;
  lead?: LeadDTO;
}

export async function sendNextSequenceStepForLead(params: {
  leadId: string;
  publicOrigin: string;
  settings: EffectiveSettings;
  forceStep?: 2 | 3 | 4;
}): Promise<SequenceStepResult> {
  const { leadId, publicOrigin, settings, forceStep } = params;

  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
    include: { emails: { orderBy: { createdAt: "asc" } } },
  });

  if (!lead) {
    throw new Error("Lead not found");
  }
  if (!lead.extractedEmail) {
    return { sent: false, skipped: true, reason: "Missing email address", step: lead.sequenceStep };
  }
  if (!lead.demoUrl) {
    return { sent: false, skipped: true, reason: "Demo site not deployed yet", step: lead.sequenceStep };
  }
  if (
    lead.replied ||
    lead.sequencePaused ||
    lead.bouncedAt ||
    lead.unsubscribedAt ||
    lead.emailStatus === "REPLIED" ||
    lead.emailStatus === "MEETING_BOOKED" ||
    lead.emailStatus === "BOUNCED" ||
    lead.emailStatus === "UNSUBSCRIBED"
  ) {
    return {
      sent: false,
      skipped: true,
      reason: lead.bouncedAt
        ? "Email bounced — sequence permanently stopped"
        : lead.unsubscribedAt || lead.emailStatus === "UNSUBSCRIBED"
          ? "Prospect opted out — sequence permanently stopped"
          : lead.sequencePaused
            ? "Sequence paused manually"
            : "Prospect already replied — sequence auto-stopped",
      step: lead.sequenceStep,
    };
  }

  const outboundEmails = lead.emails.filter((e) => e.direction === "OUTBOUND");
  const currentStep =
    lead.sequenceStep > 0
      ? lead.sequenceStep
      : lead.emailStatus === "NOT_SENT"
        ? 0
        : Math.min(4, Math.max(1, outboundEmails.length || 1));

  if (!forceStep && currentStep >= 4) {
    return {
      sent: false,
      skipped: true,
      reason: "4-step sequence already complete (4/4)",
      step: currentStep,
    };
  }

  const nextStep = (forceStep ?? Math.min(4, Math.max(2, currentStep + 1))) as 2 | 3 | 4;

  // Free live MX/A bounce pre-check before sending — mark bounced & clear dueAt so dead domains never starve the cron queue
  const mxCheck = await verifyEmailMxDeliverability(lead.extractedEmail);
  if (!mxCheck.valid) {
    await prisma.lead
      .update({
        where: { id: lead.id },
        data: {
          emailStatus: "BOUNCED",
          bouncedAt: new Date(),
          sequencePaused: true,
          followUpDueAt: null,
        },
      })
      .catch(() => {});
    emitActivityLog({
      stage: 8,
      level: "warning",
      leadId: lead.id,
      message: `Marked ${lead.businessName} (${lead.extractedEmail}) BOUNCED: ${mxCheck.reason}`,
    });
    throw new ConfigurationError(mxCheck.reason || `Unreachable email domain: ${lead.extractedEmail}`, 400);
  }

  const [meta, trackingSummary] = await Promise.all([
    getLeadContactMetaById(lead.id).catch(() => null),
    getLeadTrackingSummary(lead.id).catch(() => null),
  ]);

  const firstOutbound = outboundEmails[0];
  const lastOutbound = outboundEmails[outboundEmails.length - 1];
  const references = outboundEmails
    .map((e) => e.externalMessageId)
    .filter((id): id is string => Boolean(id));

  const painPoints = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);
  const reviews = safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []);

  const draft = await generateSequenceFollowUpEmail({
    lead: {
      businessName: lead.businessName,
      category: lead.category,
      city: lead.city,
      address: lead.address,
      phone: lead.phone,
      rating: lead.rating,
      reviewCount: lead.reviewCount,
      reviewsSummary: reviews,
      existingWebsite: lead.existingWebsite,
      extractedEmail: lead.extractedEmail,
      contactName: meta?.contactName ?? null,
      businessDescription: lead.businessDescription,
      scrapedPageTitle: lead.scrapedPageTitle,
      scrapedMetaDescription: lead.scrapedMetaDescription,
      websitePainPoints: painPoints,
      websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
        ? "NEEDS_REDESIGN"
        : "NO_WEBSITE") as WebsiteStatus,
      offerType: normalizeOfferTrack(lead.offerType),
      targetCountry: resolveLeadCountry(lead.targetCountry, lead.city).code,
    },
    demoUrl: lead.demoUrl,
    step: nextStep,
    originalSubject: firstOutbound?.subject ?? lastOutbound?.subject ?? null,
    openCount: trackingSummary?.openCount ?? 0,
    settings,
  });

  const usePlainText = settings.plainTextColdMode !== false;
  const trackingLinks = usePlainText
    ? null
    : await createEmailTrackingRecord({
        leadId: lead.id,
        recipient: lead.extractedEmail,
        targetUrl: lead.demoUrl,
        publicOrigin,
      }).catch(() => null);

  const delivery = await sendTransactionalEmail({
    to: lead.extractedEmail,
    subject: draft.subject,
    text: draft.body,
    settings,
    plainTextOnly: usePlainText,
    inReplyTo: lastOutbound?.externalMessageId ?? undefined,
    references,
    tracking:
      !usePlainText && trackingLinks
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

  const now = new Date();
  const delayDays = NEXT_STEP_DELAY_DAYS[nextStep];
  const nextFollowUpDueAt =
    nextStep < 4 && delayDays ? new Date(now.getTime() + delayDays * 24 * 60 * 60 * 1000) : null;

  const updated = await prisma.lead.update({
    where: { id: lead.id },
    data: {
      sequenceStep: nextStep,
      emailStatus: "FOLLOW_UP_SENT",
      followUpSentAt: now,
      followUpDueAt: nextFollowUpDueAt,
      pipelineStage: Math.max(lead.pipelineStage, 8),
    },
    include: { emails: { orderBy: { createdAt: "asc" } } },
  });

  const dto = serializeLead(updated, { includeHtml: false });
  dto.contactName = meta?.contactName ?? null;
  dto.contactTitle = meta?.contactTitle ?? null;
  dto.linkedinUrl = meta?.linkedinUrl ?? null;
  dto.openCount = trackingSummary?.openCount ?? 0;
  dto.lastOpenedAt = trackingSummary?.lastOpenedAt ?? null;
  dto.clickCount = trackingSummary?.clickCount ?? 0;
  dto.lastClickedAt = trackingSummary?.lastClickedAt ?? null;

  const stepLabel =
    nextStep === 2
      ? "Step 2/4 (Live Demo Reveal)"
      : nextStep === 3
        ? "Step 3/4 (Proof Bump)"
        : "Step 4/4 (Polite Breakup)";

  emitRealtimeEvent({ type: "lead:updated", lead: dto });
  emitActivityLog({
    stage: 8,
    level: "success",
    leadId: dto.id,
    message: `Sent threaded ${stepLabel} to ${dto.businessName} (${lead.extractedEmail}) via ${delivery.accountLabel || delivery.provider}.`,
  });

  return {
    sent: true,
    step: nextStep,
    provider: delivery.provider,
    lead: dto,
  };
}

export interface FollowUpSweepSummary {
  checkedAt: string;
  replySyncNewCount: number;
  processedCount: number;
  deferredCount: number;
  results: Array<{
    leadId: string;
    businessName: string;
    recipient: string;
    step: number;
    provider: string;
    status: "sent" | "skipped" | "error";
    reason?: string;
  }>;
}

/**
 * Shared follow-up sequence sweep used by both Vercel Cron (/api/cron/follow-up)
 * and the Dashboard "Run Sequence Sweep" button (/api/outreach/sweep).
 * Scans up to 50 due candidates so off-hours timezones NEVER starve prime-hours leads!
 */
export async function executeFollowUpSweep(params: {
  publicOrigin: string;
  settings: EffectiveSettings;
}): Promise<FollowUpSweepSummary> {
  const { publicOrigin, settings } = params;
  const now = new Date();

  let replySyncNewCount = 0;
  if (settings.autoSyncReplies) {
    const syncRes = await syncAllImapReplies(settings).catch(() => null);
    replySyncNewCount = syncRes?.newReplies ?? 0;
  }

  emitRealtimeEvent({ type: "stage", stage: 8, label: "4-Step Sequence Follow-Up" });

  // Fetch up to 50 eligible due leads (excluding paused/bounced/unsubscribed/missing-email/missing-demo)
  // so off-hours Pacific/Mountain/AU/UAE leads NEVER head-of-line starve US East / UK leads!
  const candidates = await prisma.lead.findMany({
    where: {
      emailStatus: { in: ["EMAILED", "FOLLOW_UP_SENT"] },
      replied: false,
      sequencePaused: false,
      bouncedAt: null,
      unsubscribedAt: null,
      extractedEmail: { not: null },
      demoUrl: { not: null },
      sequenceStep: { lt: 4 },
      followUpDueAt: { lte: now },
    },
    select: {
      id: true,
      businessName: true,
      extractedEmail: true,
      city: true,
      targetCountry: true,
      sequenceStep: true,
      followUpDueAt: true,
    },
    orderBy: [{ followUpDueAt: "asc" }],
    take: 50,
  });

  if (candidates.length === 0) {
    emitRealtimeEvent({ type: "stage", stage: null });
    emitActivityLog({
      stage: 8,
      level: "info",
      message: `Sequence Sweep ran (${replySyncNewCount} new replies synced): 0 leads currently due for Steps 2–4.`,
    });
    return {
      checkedAt: now.toISOString(),
      replySyncNewCount,
      processedCount: 0,
      deferredCount: 0,
      results: [],
    };
  }

  const MAX_SENDS_PER_RUN = 8;
  const results: FollowUpSweepSummary["results"] = [];
  let sentCount = 0;
  let deferredCount = 0;

  for (const lead of candidates) {
    if (sentCount >= MAX_SENDS_PER_RUN) break;

    if (settings.sendInBusinessHoursOnly) {
      const localInfo = getLeadLocalTimeInfo(lead.city, lead.targetCountry, now);
      // Safety valve against daily 14:00 UTC Vercel Hobby cron starvation:
      // If a lead is >48h overdue on a weekday because its timezone (Pacific/AU/UAE) never overlaps 14:00 UTC, release it cleanly instead of deadlocking forever!
      const overdueMs = lead.followUpDueAt ? now.getTime() - lead.followUpDueAt.getTime() : 0;
      const allowOverdueRelease = !localInfo.isWeekend && overdueMs > 48 * 60 * 60 * 1000;

      if (!localInfo.isPrimeBusinessHours && !allowOverdueRelease) {
        deferredCount++;
        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          recipient: lead.extractedEmail ?? "",
          step: lead.sequenceStep,
          provider: "none",
          status: "skipped",
          reason: `Deferred — client local time is ${localInfo.dayShort} ${localInfo.formattedTime} (${localInfo.statusLabel})`,
        });
        continue;
      }
    }

    try {
      const res = await sendNextSequenceStepForLead({
        leadId: lead.id,
        publicOrigin,
        settings,
      });
      if (res.sent) {
        sentCount++;
        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          recipient: lead.extractedEmail ?? "",
          step: res.step,
          provider: res.provider ?? "smtp",
          status: "sent",
        });
      } else {
        results.push({
          leadId: lead.id,
          businessName: lead.businessName,
          recipient: lead.extractedEmail ?? "",
          step: res.step,
          provider: "none",
          status: "skipped",
          reason: res.reason,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Follow-up failed";
      results.push({
        leadId: lead.id,
        businessName: lead.businessName,
        recipient: lead.extractedEmail ?? "",
        step: lead.sequenceStep,
        provider: "none",
        status: "error",
        reason: msg,
      });
      if (err instanceof ConfigurationError && err.statusCode === 429) {
        break;
      }
    }
  }

  emitRealtimeEvent({ type: "stage", stage: null });

  return {
    checkedAt: now.toISOString(),
    replySyncNewCount,
    processedCount: sentCount,
    deferredCount,
    results,
  };
}
