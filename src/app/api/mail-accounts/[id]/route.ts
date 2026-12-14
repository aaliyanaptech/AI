import { NextRequest, NextResponse } from "next/server";
import {
  deleteEmailAccount,
  getDefaultEmailAccount,
  listEmailAccounts,
  resumeAutoPausedMailbox,
  setDefaultEmailAccount,
  setMailboxWarmup,
  type EmailAccountRecord,
} from "@/lib/mail-accounts";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings, getIntegrationStatus } from "@/lib/settings";

function sanitize(acc: EmailAccountRecord) {
  return {
    ...acc,
    hasPassword: acc.smtpPass.length > 0,
    hasResendKey: acc.resendApiKey.length > 0,
    hasOAuthToken: acc.oauthAccessToken.length > 0 || acc.oauthRefreshToken.length > 0,
    smtpPass: "",
    resendApiKey: "",
    oauthAccessToken: "",
    oauthRefreshToken: "",
  };
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      setDefault?: boolean;
      resumeCircuitBreaker?: boolean;
      warmupEnabled?: boolean;
    };

    let updated: EmailAccountRecord | null = null;
    let activityMsg = "";

    if (body?.resumeCircuitBreaker) {
      updated = await resumeAutoPausedMailbox(id);
      activityMsg = updated
        ? `Resumed mailbox ${updated.email} after clearing Bounce Circuit-Breaker pause.`
        : "";
    } else if (typeof body?.warmupEnabled === "boolean") {
      updated = await setMailboxWarmup(id, body.warmupEnabled);
      activityMsg = updated
        ? `${body.warmupEnabled ? "Enabled" : "Disabled"} 4-week Auto Warmup Ramp-Up on ${updated.email}.`
        : "";
    } else if (body?.setDefault) {
      updated = await setDefaultEmailAccount(id);
      activityMsg = updated
        ? `Switched active outreach mailbox to ${updated.email} (${updated.provider}).`
        : "";
    } else {
      return NextResponse.json({ error: "Unsupported patch action" }, { status: 400 });
    }

    if (!updated) {
      return NextResponse.json({ error: "Mailbox not found" }, { status: 404 });
    }

    const [accounts, settings, activeMailbox] = await Promise.all([
      listEmailAccounts(),
      getEffectiveSettings(),
      getDefaultEmailAccount(),
    ]);
    const integrations = getIntegrationStatus(settings, activeMailbox);

    emitRealtimeEvent({ type: "settings:updated", integrations });
    if (activityMsg) {
      emitActivityLog({
        stage: null,
        level: "info",
        message: activityMsg,
      });
    }

    return NextResponse.json({
      success: true,
      account: sanitize(updated),
      accounts: accounts.map(sanitize),
      integrations,
    });
  } catch (err) {
    console.error("PATCH /api/mail-accounts/[id] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update mailbox" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const deleted = await deleteEmailAccount(id);
    if (!deleted) {
      return NextResponse.json({ error: "Mailbox not found" }, { status: 404 });
    }

    const [accounts, settings, activeMailbox] = await Promise.all([
      listEmailAccounts(),
      getEffectiveSettings(),
      getDefaultEmailAccount(),
    ]);
    const integrations = getIntegrationStatus(settings, activeMailbox);
    emitRealtimeEvent({ type: "settings:updated", integrations });

    return NextResponse.json({
      success: true,
      accounts: accounts.map(sanitize),
      integrations,
    });
  } catch (err) {
    console.error("DELETE /api/mail-accounts/[id] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete mailbox" },
      { status: 500 }
    );
  }
}
