import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { ConfigurationError } from "@/lib/ai-builder";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { executeFollowUpSweep } from "@/lib/sequence";
import { getEffectiveSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function isAuthorizedCron(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) return true;
  const authHeader = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${cronSecret}`;
  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function handleCron(req: NextRequest) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized cron invocation" }, { status: 401 });
  }
  const settings = await getEffectiveSettings();
  const summary = await executeFollowUpSweep({
    publicOrigin: resolvePublicOrigin(req),
    settings,
  });
  return NextResponse.json({ success: true, ...summary });
}

export async function GET(req: NextRequest) {
  try {
    return await handleCron(req);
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
    return await handleCron(req);
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Follow-up cron failed";
    emitActivityLog({ stage: 8, level: "error", message: `Follow-up cron error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
