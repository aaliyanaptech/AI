import crypto from "node:crypto";
import { getLeadContactMetaMap } from "./contact-name";
import { serializeLead } from "./lead-serializer";
import { prisma } from "./prisma";
import { emitActivityLog, emitRealtimeEvent } from "./realtime";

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

let trackingTableEnsured = false;

export async function ensureEmailTrackingTable(): Promise<void> {
  if (trackingTableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "EmailTracking" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "leadId" TEXT NOT NULL,
      "recipient" TEXT NOT NULL,
      "targetUrl" TEXT NOT NULL DEFAULT '',
      "sentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "openCount" INTEGER NOT NULL DEFAULT 0,
      "firstOpenAt" DATETIME,
      "lastOpenAt" DATETIME,
      "clickCount" INTEGER NOT NULL DEFAULT 0,
      "firstClickAt" DATETIME,
      "lastClickAt" DATETIME,
      "lastUserAgent" TEXT NOT NULL DEFAULT ''
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS "EmailTracking_leadId_idx" ON "EmailTracking"("leadId")`
  );
  trackingTableEnsured = true;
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
  await ensureEmailTrackingTable();
  const trackingId = crypto.randomBytes(12).toString("hex");
  const cleanTarget = (params.targetUrl ?? "").trim();
  const nowIso = new Date().toISOString();

  await prisma.$executeRawUnsafe(
    `INSERT INTO "EmailTracking" ("id", "leadId", "recipient", "targetUrl", "sentAt")
     VALUES (?, ?, ?, ?, ?)`,
    trackingId,
    params.leadId,
    params.recipient.trim().toLowerCase(),
    cleanTarget,
    nowIso
  );

  const cleanOrigin = params.publicOrigin.trim().replace(/\/$/, "");
  // Avoid embedding unreachable localhost pixel URLs when running locally (unless public HTTPS URL is configured)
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
  await ensureEmailTrackingTable();
  const rows = await prisma
    .$queryRawUnsafe<
      Array<{
        leadId: string;
        openCount: number | bigint;
        lastOpenedAt: string | null;
        clickCount: number | bigint;
        lastClickedAt: string | null;
      }>
    >(
      `SELECT
         "leadId",
         COALESCE(SUM("openCount"), 0) AS "openCount",
         MAX("lastOpenAt") AS "lastOpenedAt",
         COALESCE(SUM("clickCount"), 0) AS "clickCount",
         MAX("lastClickAt") AS "lastClickedAt"
       FROM "EmailTracking"
       GROUP BY "leadId"`
    )
    .catch(() => []);

  const map = new Map<string, LeadTrackingSummary>();
  for (const r of rows) {
    map.set(r.leadId, {
      leadId: r.leadId,
      openCount: Number(r.openCount) || 0,
      lastOpenedAt: r.lastOpenedAt ? String(r.lastOpenedAt) : null,
      clickCount: Number(r.clickCount) || 0,
      lastClickedAt: r.lastClickedAt ? String(r.lastClickedAt) : null,
    });
  }
  return map;
}

export async function getLeadTrackingSummary(leadId: string): Promise<LeadTrackingSummary> {
  await ensureEmailTrackingTable();
  const rows = await prisma
    .$queryRawUnsafe<
      Array<{
        openCount: number | bigint;
        lastOpenedAt: string | null;
        clickCount: number | bigint;
        lastClickedAt: string | null;
      }>
    >(
      `SELECT
         COALESCE(SUM("openCount"), 0) AS "openCount",
         MAX("lastOpenAt") AS "lastOpenedAt",
         COALESCE(SUM("clickCount"), 0) AS "clickCount",
         MAX("lastClickAt") AS "lastClickedAt"
       FROM "EmailTracking"
       WHERE "leadId" = ?`,
      leadId
    )
    .catch(() => []);

  const r = rows[0];
  return {
    leadId,
    openCount: Number(r?.openCount ?? 0) || 0,
    lastOpenedAt: r?.lastOpenedAt ? String(r.lastOpenedAt) : null,
    clickCount: Number(r?.clickCount ?? 0) || 0,
    lastClickedAt: r?.lastClickedAt ? String(r.lastClickedAt) : null,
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

async function broadcastTrackedLeadUpdate(leadId: string, logMessage: string): Promise<void> {
  try {
    const [lead, tracking, metaMap] = await Promise.all([
      prisma.lead.findUnique({
        where: { id: leadId },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      }),
      getLeadTrackingSummary(leadId),
      getLeadContactMetaMap().catch(() => new Map()),
    ]);

    if (!lead) return;
    const dto = serializeLead(lead);
    const meta = metaMap.get(lead.id);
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
  } catch {
    // Non-fatal
  }
}

export async function recordEmailOpen(params: {
  trackingId: string;
  userAgent: string;
}): Promise<{ recorded: boolean; openCount: number }> {
  await ensureEmailTrackingTable();
  const rows = await prisma
    .$queryRawUnsafe<
      Array<{
        id: string;
        leadId: string;
        sentAt: string;
        openCount: number;
      }>
    >(`SELECT "id", "leadId", "sentAt", "openCount" FROM "EmailTracking" WHERE "id" = ? LIMIT 1`, params.trackingId)
    .catch(() => []);

  const row = rows[0];
  if (!row) return { recorded: false, openCount: 0 };

  if (isLikelySecurityScanner(params.userAgent)) {
    return { recorded: false, openCount: Number(row.openCount) || 0 };
  }

  // Ignore instant pre-fetches within 4 seconds of email send
  const sentAtMs = new Date(row.sentAt).getTime();
  if (!Number.isNaN(sentAtMs) && Date.now() - sentAtMs < 4000) {
    return { recorded: false, openCount: Number(row.openCount) || 0 };
  }

  const nowIso = new Date().toISOString();
  const nextCount = (Number(row.openCount) || 0) + 1;
  await prisma.$executeRawUnsafe(
    `UPDATE "EmailTracking"
     SET "openCount" = "openCount" + 1,
         "firstOpenAt" = COALESCE("firstOpenAt", ?),
         "lastOpenAt" = ?,
         "lastUserAgent" = ?
     WHERE "id" = ?`,
    nowIso,
    nowIso,
    params.userAgent.slice(0, 220),
    row.id
  );

  await broadcastTrackedLeadUpdate(
    row.leadId,
    `Email OPENED by {business} (${nextCount}x)!`
  );

  return { recorded: true, openCount: nextCount };
}

export async function recordEmailClick(params: {
  trackingId: string;
  userAgent: string;
}): Promise<{ targetUrl: string | null; clickCount: number }> {
  await ensureEmailTrackingTable();
  const rows = await prisma
    .$queryRawUnsafe<
      Array<{
        id: string;
        leadId: string;
        targetUrl: string;
        clickCount: number;
      }>
    >(
      `SELECT "id", "leadId", "targetUrl", "clickCount" FROM "EmailTracking" WHERE "id" = ? LIMIT 1`,
      params.trackingId
    )
    .catch(() => []);

  const row = rows[0];
  if (!row || !row.targetUrl) return { targetUrl: null, clickCount: 0 };

  // Validate stored targetUrl is strictly http(s)
  let safeUrl: string | null = null;
  try {
    const parsed = new URL(row.targetUrl);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      safeUrl = parsed.toString();
    }
  } catch {
    safeUrl = null;
  }
  if (!safeUrl) return { targetUrl: null, clickCount: 0 };

  if (!isLikelySecurityScanner(params.userAgent)) {
    const nowIso = new Date().toISOString();
    const nextClicks = (Number(row.clickCount) || 0) + 1;
    // A real link click also confirms the email was opened (even if images were blocked!)
    await prisma.$executeRawUnsafe(
      `UPDATE "EmailTracking"
       SET "clickCount" = "clickCount" + 1,
           "firstClickAt" = COALESCE("firstClickAt", ?),
           "lastClickAt" = ?,
           "openCount" = CASE WHEN "openCount" = 0 THEN 1 ELSE "openCount" END,
           "firstOpenAt" = COALESCE("firstOpenAt", ?),
           "lastOpenAt" = COALESCE("lastOpenAt", ?),
           "lastUserAgent" = ?
       WHERE "id" = ?`,
      nowIso,
      nowIso,
      nowIso,
      nowIso,
      params.userAgent.slice(0, 220),
      row.id
    );

    await broadcastTrackedLeadUpdate(
      row.leadId,
      `HOT LEAD: {business} CLICKED your live demo website (${nextClicks}x)!`
    );

    return { targetUrl: safeUrl, clickCount: nextClicks };
  }

  return { targetUrl: safeUrl, clickCount: Number(row.clickCount) || 0 };
}

// 43-byte 1x1 fully transparent GIF
export const TRANSPARENT_1X1_GIF = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);
