import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { emitRealtimeEvent } from "@/lib/realtime";
import { sendNextSequenceStepForLead } from "@/lib/sequence";
import { getEffectiveSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const maxDuration = 60;

const schema = z.object({
  leadId: z.string().min(1),
  forceStep: z.union([z.literal(2), z.literal(3), z.literal(4)]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "leadId is required", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    emitRealtimeEvent({ type: "stage", stage: 8, label: "Threaded Follow-Up" });

    const res = await sendNextSequenceStepForLead({
      leadId: parsed.data.leadId,
      publicOrigin: resolvePublicOrigin(req),
      settings,
      forceStep: parsed.data.forceStep,
    });

    emitRealtimeEvent({ type: "stage", stage: null });

    if (!res.sent) {
      return NextResponse.json(
        { error: res.reason || "Follow-up skipped", skipped: true },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      step: res.step,
      provider: res.provider,
      lead: res.lead,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to send threaded follow-up";
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
