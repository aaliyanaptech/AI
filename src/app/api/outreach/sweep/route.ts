import { NextRequest, NextResponse } from "next/server";
import { ConfigurationError } from "@/lib/ai-builder";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { executeFollowUpSweep } from "@/lib/sequence";
import { getEffectiveSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Dashboard-facing manual/interactive Sequence Sweep endpoint.
 * Shares executeFollowUpSweep() with /api/cron/follow-up so setting CRON_SECRET
 * on Vercel never causes 401 errors when clicking "Run Sequence Sweep" in the Dashboard.
 */
export async function POST(req: NextRequest) {
  try {
    const settings = await getEffectiveSettings();
    const summary = await executeFollowUpSweep({
      publicOrigin: resolvePublicOrigin(req),
      settings,
    });
    return NextResponse.json({ success: true, ...summary });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Sequence sweep failed";
    emitActivityLog({ stage: 8, level: "error", message: `Sequence sweep error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
