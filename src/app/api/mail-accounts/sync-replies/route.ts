import { NextResponse } from "next/server";
import { syncAllImapReplies } from "@/lib/imap-reply-sync";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST() {
  try {
    emitRealtimeEvent({ type: "stage", stage: 7, label: "Syncing Inbox Replies" });
    const summary = await syncAllImapReplies();
    emitRealtimeEvent({ type: "stage", stage: null });

    if (summary.newReplies === 0 && summary.checkedAccounts > 0) {
      emitActivityLog({
        stage: 7,
        level: "info",
        message: `Checked ${summary.checkedAccounts} IMAP inbox(es): 0 new prospect replies found.`,
      });
    }

    return NextResponse.json({
      success: true,
      ...summary,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to sync IMAP replies";
    emitActivityLog({ stage: 7, level: "error", message: `Inbox sync error: ${message}` });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
