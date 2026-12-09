import { NextRequest, NextResponse } from "next/server";
import { upsertOAuthEmailAccount } from "@/lib/mail-accounts";
import {
  exchangeOAuthCodeForProfile,
  isOAuthProviderKey,
  OAUTH_PROVIDER_SPECS,
  resolvePublicOrigin,
} from "@/lib/oauth-mail";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { safeJsonForScript } from "@/lib/security";
import { getEffectiveSettings, getIntegrationStatus } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

function popupResultResponse(params: {
  origin: string;
  ok: boolean;
  provider: string;
  email?: string;
  error?: string;
}) {
  const payload = safeJsonForScript({
    type: "leadforge-oauth-result",
    ok: params.ok,
    provider: params.provider,
    email: params.email ?? "",
    error: params.error ?? "",
  });

  const fallbackUrl = params.ok
    ? `${params.origin}/mail?oauth_connected=${encodeURIComponent(params.provider)}&email=${encodeURIComponent(params.email ?? "")}`
    : `${params.origin}/mail?oauth_error=${encodeURIComponent(params.error ?? "Authentication failed")}`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><title>Connecting Mailbox...</title></head>
<body style="background:#0B0B0F;color:#F4F4F5;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
  <div style="text-align:center;padding:28px;border:1px solid rgba(255,255,255,0.1);border-radius:16px;background:#14141B;max-width:360px;">
    <p style="font-size:14px;font-weight:600;margin:0 0 6px;">${params.ok ? "Mailbox Connected!" : "Authentication Failed"}</p>
    <p style="font-size:12px;color:#A1A1AA;margin:0;">Returning to LeadForge AI...</p>
  </div>
  <script>
    (function() {
      var data = ${payload};
      if (window.opener && !window.opener.closed) {
        window.opener.postMessage(data, ${safeJsonForScript(params.origin)});
        setTimeout(function() { window.close(); }, 250);
      } else {
        window.location.replace(${safeJsonForScript(fallbackUrl)});
      }
    })();
  </script>
</body>
</html>`;

  const res = new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
  res.cookies.delete("leadforge_oauth_state");
  res.cookies.delete("leadforge_oauth_mode");
  return res;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  const origin = resolvePublicOrigin(req);
  const isPopup = req.cookies.get("leadforge_oauth_mode")?.value === "popup";

  const fail = (message: string) => {
    if (isPopup) {
      return popupResultResponse({ origin, ok: false, provider, error: message });
    }
    const res = NextResponse.redirect(
      `${origin}/mail?oauth_error=${encodeURIComponent(message)}`
    );
    res.cookies.delete("leadforge_oauth_state");
    res.cookies.delete("leadforge_oauth_mode");
    return res;
  };

  if (!isOAuthProviderKey(provider)) {
    return fail("Unsupported OAuth provider.");
  }

  const errorParam = req.nextUrl.searchParams.get("error");
  if (errorParam) {
    const errorDesc = req.nextUrl.searchParams.get("error_description") || errorParam;
    return fail(`Provider rejected login: ${errorDesc}`);
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get("leadforge_oauth_state")?.value;

  if (!code) {
    return fail("Missing authorization code from provider.");
  }
  if (!state || !expectedState || state !== expectedState) {
    return fail("OAuth state verification failed. Please click Connect again.");
  }

  try {
    const profile = await exchangeOAuthCodeForProfile({ provider, code, origin });
    const spec = OAUTH_PROVIDER_SPECS[provider];

    if (provider === "google" && !profile.scope.includes("gmail.send")) {
      return fail(
        'Google login succeeded, but "Send email on your behalf" permission was NOT checked! Click "Connect with Google" again and make sure you TICK the "Send email on your behalf" checkbox on Google\'s consent screen.'
      );
    }

    const saved = await upsertOAuthEmailAccount({
      provider: spec.mailProvider,
      email: profile.email,
      displayName: profile.displayName,
      accessToken: profile.accessToken,
      refreshToken: profile.refreshToken,
      expiresAtIso: profile.expiresAtIso,
      scope: profile.scope,
    });

    const settings = await getEffectiveSettings();
    const integrations = getIntegrationStatus(settings, saved);

    emitRealtimeEvent({ type: "settings:updated", integrations });
    emitActivityLog({
      stage: null,
      level: "success",
      message: `Authenticated & attached ${spec.displayName} via OAuth 2.0: ${saved.email}`,
    });

    if (isPopup) {
      return popupResultResponse({
        origin,
        ok: true,
        provider,
        email: saved.email,
      });
    }

    const res = NextResponse.redirect(
      `${origin}/mail?oauth_connected=${encodeURIComponent(provider)}&email=${encodeURIComponent(saved.email)}`
    );
    res.cookies.delete("leadforge_oauth_state");
    res.cookies.delete("leadforge_oauth_mode");
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OAuth callback failed";
    emitActivityLog({
      stage: null,
      level: "error",
      message: `OAuth login failed (${provider}): ${msg}`,
    });
    return fail(msg);
  }
}
