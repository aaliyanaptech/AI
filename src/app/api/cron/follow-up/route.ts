import { NextRequest, NextResponse } from "next/server";
import { ConfigurationError } from "@/lib/ai-builder";
import { syncAllImapReplies } from "@/lib/imap-reply-sync";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { sendNextSequenceStepForLead } from "@/lib/sequence";
import { getEffectiveSettings } from "@/lib/settings";
import { getLeadLocalTimeInfo } from "@/lib/timezone";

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

  // Always check Hostinger/IMAP replies BEFORE sending follow-ups so replied leads auto-stop!
  let replySyncNewCount = 0;
  if (settings.autoSyncReplies) {
    const syncRes = await syncAllImapReplies(settings).catch(() => null);
    replySyncNewCount = syncRes?.newReplies ?? 0;
  }

  emitRealtimeEvent({ type: "stage", stage: 8, label: "4-Step Sequence Follow-Up" });

  // Batch up to 8 leads per cron run to finish comfortably inside Vercel's 60s timeout
  const dueLeads = await prisma.lead.findMany({
    where: {
      emailStatus: { in: ["EMAILED", "FOLLOW_UP_SENT"] },
      replied: false,
      sequenceStep: { lt: 4 },
      followUpDueAt: { lte: now },
    },
    orderBy: [{ followUpDueAt: "asc" }],
    take: 8,
  });

  if (dueLeads.length === 0) {
    emitRealtimeEvent({ type: "stage", stage: null });
    emitActivityLog({
      stage: 8,
      level: "info",
      message: `Sequence Cron ran (${replySyncNewCount} new replies synced): 0 leads currently due for Steps 2–4.`,
    });
    return NextResponse.json({
      success: true,
      checkedAt: now.toISOString(),
      replySyncNewCount,
      processedCount: 0,
      results: [],
    });
  }

  const publicOrigin = resolvePublicOrigin(req);
  const results: Array<{
    leadId: string;
    businessName: string;
    recipient: string;
    step: number;
    provider: string;
    status: "sent" | "skipped" | "error";
    reason?: string;
  }> = [];

  for (const lead of dueLeads) {
    if (settings.sendInBusinessHoursOnly) {
      const localInfo = getLeadLocalTimeInfo(lead.city, lead.targetCountry, now);
      if (!localInfo.isPrimeBusinessHours) {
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
      // If daily sending cap reached, stop the remaining batch cleanly
      if (err instanceof ConfigurationError && err.statusCode === 429) {
        break;
      }
    }
  }

  emitRealtimeEvent({ type: "stage", stage: null });

  return NextResponse.json({
    success: true,
    checkedAt: now.toISOString(),
    replySyncNewCount,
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
