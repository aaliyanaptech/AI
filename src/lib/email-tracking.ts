import crypto from "node:crypto";
import { sendHotLeadAlertEmail } from "./alerts";
import { getLeadContactMetaById } from "./contact-name";
import { serializeLead } from "./lead-serializer";
import { prisma } from "./prisma";
import { emitActivityLog, emitRealtimeEvent } from "./realtime";
import type { LeadDTO } from "./types";

export interface LeadTrackingSummary {
  leadId: string;
  openCount: number;
  lastOpenedAt: string | null;
  clickCount: number;
  lastClickedAt: string | null;
}

export interface CreatedTrackingLinks {
  trackingId: string;
  openPixelUrl: string | null;
  clickTrackUrl: string | null;
}

export async function ensureEmailTrackingTable(): Promise<void> {
  // Managed natively by Prisma schema on PostgreSQL
}

function isLocalhostOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "0.0.0.0";
  } catch {
    return true;
  }
}

export async function createEmailTrackingRecord(params: {
  leadId: string;
  recipient: string;
  targetUrl?: string | null;
  publicOrigin: string;
}): Promise<CreatedTrackingLinks> {
  const trackingId = crypto.randomBytes(12).toString("hex");
  const cleanTarget = (params.targetUrl ?? "").trim();

  await prisma.emailTracking.create({
    data: {
      id: trackingId,
      leadId: params.leadId,
      recipient: params.recipient.trim().toLowerCase(),
      targetUrl: cleanTarget,
      sentAt: new Date(),
    },
  });

  const cleanOrigin = params.publicOrigin.trim().replace(/\/$/, "");
  const fallbackPublic = (process.env.PUBLIC_TRACKING_URL || "").trim().replace(/\/$/, "");
  const effectiveOrigin = !isLocalhostOrigin(cleanOrigin)
    ? cleanOrigin
    : fallbackPublic && !isLocalhostOrigin(fallbackPublic)
      ? fallbackPublic
      : "";

  if (!effectiveOrigin) {
    return { trackingId, openPixelUrl: null, clickTrackUrl: null };
  }

  return {
    trackingId,
    openPixelUrl: `${effectiveOrigin}/api/track/open/${trackingId}`,
    clickTrackUrl: cleanTarget ? `${effectiveOrigin}/api/track/click/${trackingId}` : null,
  };
}

export async function getLeadTrackingSummaryMap(): Promise<Map<string, LeadTrackingSummary>> {
  const grouped = await prisma.emailTracking
    .groupBy({
      by: ["leadId"],
      _sum: { openCount: true, clickCount: true },
      _max: { lastOpenAt: true, lastClickAt: true },
    })
    .catch(() => []);

  const map = new Map<string, LeadTrackingSummary>();
  for (const r of grouped) {
    map.set(r.leadId, {
      leadId: r.leadId,
      openCount: r._sum.openCount ?? 0,
      lastOpenedAt: r._max.lastOpenAt ? r._max.lastOpenAt.toISOString() : null,
      clickCount: r._sum.clickCount ?? 0,
      lastClickedAt: r._max.lastClickAt ? r._max.lastClickAt.toISOString() : null,
    });
  }
  return map;
}

export async function getLeadTrackingSummary(leadId: string): Promise<LeadTrackingSummary> {
  const agg = await prisma.emailTracking
    .aggregate({
      where: { leadId },
      _sum: { openCount: true, clickCount: true },
      _max: { lastOpenAt: true, lastClickAt: true },
    })
    .catch(() => null);

  return {
    leadId,
    openCount: agg?._sum.openCount ?? 0,
    lastOpenedAt: agg?._max.lastOpenAt ? agg._max.lastOpenAt.toISOString() : null,
    clickCount: agg?._sum.clickCount ?? 0,
    lastClickedAt: agg?._max.lastClickAt ? agg._max.lastClickAt.toISOString() : null,
  };
}

const SECURITY_SCANNER_UA_RX =
  /barracuda|mimecast|proofpoint|safelinks|defender|symantec|forcepoint|ironport|messagelabs|curl\/|wget\/|python-requests|go-http-client|headlesschrome|bingbot|ahrefsbot|semrushbot|slackbot|facebookexternalhit|whatsapp/i;

function isLikelySecurityScanner(userAgent: string): boolean {
  if (!userAgent) return false;
  // GoogleImageProxy is Gmail's real human email image loader — ALWAYS allow it!
  if (/googleimageproxy/i.test(userAgent)) return false;
  return SECURITY_SCANNER_UA_RX.test(userAgent);
}

export async function deleteEmailTrackingForLead(leadId?: string | string[]): Promise<void> {
  if (!leadId) {
    await prisma.emailTracking.deleteMany({}).catch(() => {});
    return;
  }
  if (Array.isArray(leadId)) {
    if (leadId.length === 0) return;
    await prisma.emailTracking.deleteMany({ where: { leadId: { in: leadId } } }).catch(() => {});
    return;
  }
  await prisma.emailTracking.deleteMany({ where: { leadId } }).catch(() => {});
}

async function broadcastTrackedLeadUpdate(
  leadId: string,
  logMessage: string
): Promise<LeadDTO | null> {
  try {
    const [lead, tracking, meta] = await Promise.all([
      prisma.lead.findUnique({
        where: { id: leadId },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      }),
      getLeadTrackingSummary(leadId),
      getLeadContactMetaById(leadId).catch(() => null),
    ]);

    if (!lead) return null;
    const dto = serializeLead(lead, { includeHtml: false });
    if (meta) {
      dto.contactName = meta.contactName || null;
      dto.contactTitle = meta.contactTitle || null;
      dto.linkedinUrl = meta.linkedinUrl || null;
    }
    dto.openCount = tracking.openCount;
    dto.lastOpenedAt = tracking.lastOpenedAt;
    dto.clickCount = tracking.clickCount;
    dto.lastClickedAt = tracking.lastClickedAt;

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitActivityLog({
      stage: 6,
      level: "success",
      leadId: lead.id,
      message: logMessage.replace("{business}", lead.businessName),
    });
    return dto;
  } catch {
    return null;
  }
}

export async function recordEmailOpen(params: {
  trackingId: string;
  userAgent: string;
  appOrigin?: string;
}): Promise<{ recorded: boolean; openCount: number }> {
  const row = await prisma.emailTracking
    .findUnique({
      where: { id: params.trackingId },
      select: { id: true, leadId: true, sentAt: true, openCount: true, firstOpenAt: true },
    })
    .catch(() => null);

  if (!row) return { recorded: false, openCount: 0 };

  if (isLikelySecurityScanner(params.userAgent)) {
    return { recorded: false, openCount: row.openCount };
  }

  // Ignore instant pre-fetches within 4 seconds of email send
  if (Date.now() - row.sentAt.getTime() < 4000) {
    return { recorded: false, openCount: row.openCount };
  }

  const now = new Date();
  const updatedRow = await prisma.emailTracking.update({
    where: { id: row.id },
    data: {
      openCount: { increment: 1 },
      firstOpenAt: row.firstOpenAt ?? now,
      lastOpenAt: now,
      lastUserAgent: params.userAgent.slice(0, 220),
    },
    select: { openCount: true },
  });
  const nextCount = updatedRow.openCount;

  const updatedDto = await broadcastTrackedLeadUpdate(
    row.leadId,
    `Email OPENED by {business} (${nextCount}x)!`
  );

  // Notify user on repeat open (2x = prospect came back & re-read your note)
  if (nextCount === 2 && updatedDto) {
    await sendHotLeadAlertEmail({
      eventType: "HOT_OPENER",
      lead: updatedDto,
      detail: `Opened ${nextCount} times — great moment to send Step 2/4 or follow up.`,
      appOrigin: params.appOrigin,
    }).catch(() => {});
  }

  return { recorded: true, openCount: nextCount };
}

export async function recordEmailClick(params: {
  trackingId: string;
  userAgent: string;
  appOrigin?: string;
}): Promise<{ targetUrl: string | null; clickCount: number }> {
  const row = await prisma.emailTracking
    .findUnique({
      where: { id: params.trackingId },
      select: {
        id: true,
        leadId: true,
        targetUrl: true,
        clickCount: true,
        openCount: true,
        firstOpenAt: true,
        lastOpenAt: true,
        firstClickAt: true,
      },
    })
    .catch(() => null);

  if (!row || !row.targetUrl) return { targetUrl: null, clickCount: 0 };

  let safeUrl: string | null = null;
  try {
    const parsed = new URL(row.targetUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      // Tag redirect with tk=1 so demo-banner's /api/demo-visit beacon does NOT double-count this exact click!
      if (!parsed.searchParams.has("tk")) {
        parsed.searchParams.set("tk", "1");
      }
      safeUrl = parsed.toString();
    }
  } catch {
    safeUrl = null;
  }
  if (!safeUrl) return { targetUrl: null, clickCount: 0 };

  if (!isLikelySecurityScanner(params.userAgent)) {
    const now = new Date();
    const updatedRow = await prisma.emailTracking.update({
      where: { id: row.id },
      data: {
        clickCount: { increment: 1 },
        firstClickAt: row.firstClickAt ?? now,
        lastClickAt: now,
        ...(row.openCount === 0 ? { openCount: 1 } : {}),
        firstOpenAt: row.firstOpenAt ?? now,
        lastOpenAt: row.lastOpenAt ?? now,
        lastUserAgent: params.userAgent.slice(0, 220),
      },
      select: { clickCount: true },
    });
    const nextClicks = updatedRow.clickCount;

    const updatedDto = await broadcastTrackedLeadUpdate(
      row.leadId,
      `HOT LEAD: {business} CLICKED your live demo website (${nextClicks}x)!`
    );

    if ((nextClicks === 1 || nextClicks === 3) && updatedDto) {
      await sendHotLeadAlertEmail({
        eventType: "DEMO_CLICKED",
        lead: updatedDto,
        detail: `Prospect clicked their live demo URL (${nextClicks}x). Follow up within 5 minutes for highest close rate!`,
        appOrigin: params.appOrigin,
      }).catch(() => {});
    }

    return { targetUrl: safeUrl, clickCount: nextClicks };
  }

  return { targetUrl: safeUrl, clickCount: row.clickCount };
}

/**
 * Records a REAL human browser visit fired directly from the live demo page (/api/demo-visit).
 * Zero email tracking pixels and zero mismatched email redirects needed — 100% Primary-Inbox safe!
 */
export async function recordDirectDemoVisitBySlug(params: {
  slug: string;
  userAgent: string;
  appOrigin?: string;
}): Promise<{ recorded: boolean; clickCount: number }> {
  if (isLikelySecurityScanner(params.userAgent)) {
    return { recorded: false, clickCount: 0 };
  }

  const lead = await prisma.lead
    .findUnique({
      where: { slug: params.slug },
      select: { id: true, businessName: true, extractedEmail: true, demoUrl: true, emailStatus: true },
    })
    .catch(() => null);
  if (!lead) return { recorded: false, clickCount: 0 };

  const now = new Date();
  const existing = await prisma.emailTracking
    .findFirst({
      where: { leadId: lead.id },
      orderBy: { sentAt: "desc" },
    })
    .catch(() => null);

  // Deduplicate rapid duplicate beacons (e.g. click-tracker redirect + page beacon within 15 seconds)
  if (existing?.lastClickAt && now.getTime() - existing.lastClickAt.getTime() < 15_000) {
    return { recorded: false, clickCount: existing.clickCount };
  }

  let nextClicks = 1;
  if (existing) {
    const updatedRow = await prisma.emailTracking.update({
      where: { id: existing.id },
      data: {
        clickCount: { increment: 1 },
        firstClickAt: existing.firstClickAt ?? now,
        lastClickAt: now,
        ...(existing.openCount === 0 ? { openCount: 1 } : {}),
        firstOpenAt: existing.firstOpenAt ?? now,
        lastOpenAt: existing.lastOpenAt ?? now,
        lastUserAgent: params.userAgent.slice(0, 220),
      },
      select: { clickCount: true },
    });
    nextClicks = updatedRow.clickCount;
  } else {
    const trackingId = crypto.randomBytes(12).toString("hex");
    await prisma.emailTracking.create({
      data: {
        id: trackingId,
        leadId: lead.id,
        recipient: (lead.extractedEmail || "direct-demo-visitor").toLowerCase(),
        targetUrl: lead.demoUrl || "",
        sentAt: now,
        openCount: 1,
        firstOpenAt: now,
        lastOpenAt: now,
        clickCount: 1,
        firstClickAt: now,
        lastClickAt: now,
        lastUserAgent: params.userAgent.slice(0, 220),
      },
    });
  }

  const updatedDto = await broadcastTrackedLeadUpdate(
    lead.id,
    `HOT LEAD: {business} OPENED your live demo in browser (${nextClicks}x)!`
  );

  // Only fire Hot-Lead email alerts for contacted leads (prevents accidental agency test previews before sending)
  if ((nextClicks === 1 || nextClicks === 3) && updatedDto && lead.emailStatus !== "NOT_SENT") {
    await sendHotLeadAlertEmail({
      eventType: "DEMO_CLICKED",
      lead: updatedDto,
      detail: `Real human browser visit detected on ${lead.businessName}'s live demo (${nextClicks}x). Follow up while they're actively reviewing it!`,
      appOrigin: params.appOrigin,
    }).catch(() => {});
  }

  return { recorded: true, clickCount: nextClicks };
}

// 43-byte 1x1 fully transparent GIF
export const TRANSPARENT_1X1_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);
