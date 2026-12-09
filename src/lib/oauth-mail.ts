import fs from "node:fs/promises";
import path from "node:path";
import nodemailer from "nodemailer";
import { ConfigurationError } from "./ai-builder";
import { updateOAuthTokens, type EmailAccountRecord } from "./mail-accounts";
import { prisma } from "./prisma";
import { formatRfc5322From, stripHeaderCrlf } from "./security";

export type OAuthProviderKey = "google" | "microsoft" | "yahoo";

export interface OAuthAppCredentials {
  provider: OAuthProviderKey;
  clientId: string;
  clientSecret: string;
  configured: boolean;
}

interface ProviderOAuthSpec {
  key: OAuthProviderKey;
  mailProvider: "gmail" | "outlook" | "yahoo";
  displayName: string;
  authUrl: string;
  tokenUrl: string;
  scopes: string[];
  envClientId: string;
  envClientSecret: string;
  consoleUrl: string;
  setupSteps: string[];
}

export const OAUTH_PROVIDER_SPECS: Record<OAuthProviderKey, ProviderOAuthSpec> = {
  google: {
    key: "google",
    mailProvider: "gmail",
    displayName: "Google / Gmail",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    scopes: [
      "openid",
      "email",
      "profile",
      "https://www.googleapis.com/auth/gmail.send",
    ],
    envClientId: "GOOGLE_OAUTH_CLIENT_ID",
    envClientSecret: "GOOGLE_OAUTH_CLIENT_SECRET",
    consoleUrl: "https://console.cloud.google.com/apis/credentials",
    setupSteps: [
      "Open Google Cloud Console -> APIs & Services -> Enable 'Gmail API'.",
      "Go to Credentials -> Create Credentials -> OAuth Client ID -> Web Application.",
      "Add the Redirect URI shown below under 'Authorized redirect URIs', then paste your Client ID & Client Secret here.",
    ],
  },
  microsoft: {
    key: "microsoft",
    mailProvider: "outlook",
    displayName: "Microsoft Outlook / Office 365",
    authUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    scopes: [
      "openid",
      "email",
      "profile",
      "offline_access",
      "https://graph.microsoft.com/Mail.Send",
      "https://graph.microsoft.com/User.Read",
    ],
    envClientId: "MICROSOFT_OAUTH_CLIENT_ID",
    envClientSecret: "MICROSOFT_OAUTH_CLIENT_SECRET",
    consoleUrl: "https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade",
    setupSteps: [
      "Open Microsoft Entra / Azure App Registrations -> New Registration (select Personal + Work/School accounts).",
      "Under Authentication -> Add Web Platform and paste the Redirect URI shown below.",
      "Under Certificates & Secrets -> create a Client Secret and paste both Application (Client) ID and Secret Value here.",
    ],
  },
  yahoo: {
    key: "yahoo",
    mailProvider: "yahoo",
    displayName: "Yahoo Mail",
    authUrl: "https://api.login.yahoo.com/oauth2/request_auth",
    tokenUrl: "https://api.login.yahoo.com/oauth2/get_token",
    scopes: ["openid", "email", "profile", "mail-w"],
    envClientId: "YAHOO_OAUTH_CLIENT_ID",
    envClientSecret: "YAHOO_OAUTH_CLIENT_SECRET",
    consoleUrl: "https://developer.yahoo.com/apps/",
    setupSteps: [
      "Open Yahoo Developer Network -> Create an App -> Web Application.",
      "Add the Redirect URI shown below and enable Email / Mail Write (mail-w) & OpenID permissions.",
      "Copy your Client ID and Client Secret and paste them here.",
    ],
  },
};

export function isOAuthProviderKey(val: string): val is OAuthProviderKey {
  return val === "google" || val === "microsoft" || val === "yahoo";
}

export function mailProviderToOAuthKey(provider: string): OAuthProviderKey | null {
  if (provider === "gmail") return "google";
  if (provider === "outlook") return "microsoft";
  if (provider === "yahoo") return "yahoo";
  return null;
}

export async function getOAuthProviderCredentials(
  provider: OAuthProviderKey
): Promise<OAuthAppCredentials> {
  const spec = OAUTH_PROVIDER_SPECS[provider];
  let row: { clientId: string; clientSecret: string } | null = null;
  try {
    row = await prisma.oAuthProviderConfig.findUnique({
      where: { provider },
      select: { clientId: true, clientSecret: true },
    });
  } catch {
    row = null;
  }

  const clientId = (row?.clientId || process.env[spec.envClientId] || "").trim();
  const clientSecret = (row?.clientSecret || process.env[spec.envClientSecret] || "").trim();

  return {
    provider,
    clientId,
    clientSecret,
    configured: Boolean(clientId && clientSecret),
  };
}

export async function listAllOAuthConfigs(): Promise<
  Array<{
    provider: OAuthProviderKey;
    displayName: string;
    configured: boolean;
    clientId: string;
    hasClientSecret: boolean;
    consoleUrl: string;
    setupSteps: string[];
  }>
> {
  const keys: OAuthProviderKey[] = ["google", "microsoft", "yahoo"];
  const results = [];
  for (const key of keys) {
    const creds = await getOAuthProviderCredentials(key);
    const spec = OAUTH_PROVIDER_SPECS[key];
    results.push({
      provider: key,
      displayName: spec.displayName,
      configured: creds.configured,
      clientId: creds.clientId,
      hasClientSecret: creds.clientSecret.length > 0,
      consoleUrl: spec.consoleUrl,
      setupSteps: spec.setupSteps,
    });
  }
  return results;
}

export async function saveOAuthProviderCredentials(params: {
  provider: OAuthProviderKey;
  clientId: string;
  clientSecret?: string;
}): Promise<OAuthAppCredentials> {
  const existing = await getOAuthProviderCredentials(params.provider);
  const nextId = params.clientId.trim();
  const nextSecret =
    params.clientSecret && params.clientSecret.trim().length > 0
      ? params.clientSecret.trim()
      : existing.clientSecret;

  await prisma.oAuthProviderConfig.upsert({
    where: { provider: params.provider },
    create: {
      provider: params.provider,
      clientId: nextId,
      clientSecret: nextSecret,
    },
    update: {
      clientId: nextId,
      clientSecret: nextSecret,
    },
  });

  // Also sync to process.env and local .env (skip filesystem writes on read-only Vercel serverless)
  const spec = OAUTH_PROVIDER_SPECS[params.provider];
  process.env[spec.envClientId] = nextId;
  process.env[spec.envClientSecret] = nextSecret;

  if (process.env.VERCEL !== "1") {
    try {
      await upsertEnvPairs({
        [spec.envClientId]: nextId,
        [spec.envClientSecret]: nextSecret,
      });
    } catch {
      // Non-fatal; stored in PostgreSQL
    }
  }

  return getOAuthProviderCredentials(params.provider);
}

async function upsertEnvPairs(pairs: Record<string, string>): Promise<void> {
  const envPath = process.env.LEADFORGE_ENV_PATH || path.join(process.cwd(), ".env");
  let content = "";
  try {
    content = await fs.readFile(envPath, "utf8");
  } catch {
    content = process.env.DATABASE_URL ? `DATABASE_URL="${process.env.DATABASE_URL}"\n` : "";
  }
  const lines = content.split(/\r?\n/);
  const seen = new Set<string>();
  const escapeEnv = (v: string) =>
    v.replace(/\\/g, "\\\\").replace(/\r/g, "").replace(/\n/g, "\\n").replace(/"/g, '\\"');
  const out = lines.map((line) => {
    const m = line.match(/^([A-Z0-9_]+)=/);
    if (!m) return line;
    const key = m[1];
    if (key in pairs) {
      seen.add(key);
      return `${key}="${escapeEnv(pairs[key])}"`;
    }
    return line;
  });
  for (const [k, v] of Object.entries(pairs)) {
    if (!seen.has(k)) {
      out.push(`${k}="${escapeEnv(v)}"`);
    }
  }
  await fs.writeFile(envPath, out.filter((l, i, arr) => i < arr.length - 1 || l !== "").join("\n") + "\n", "utf8");
}

export function getOAuthRedirectUri(origin: string, provider: OAuthProviderKey): string {
  return `${origin.replace(/\/$/, "")}/api/auth/mail/${provider}/callback`;
}

function isValidHostHeader(host: string): boolean {
  if (!host || host.length > 253 || host.startsWith("0.0.0.0")) return false;
  return /^[a-z0-9.-]+(?::\d{1,5})?$/i.test(host);
}

export function resolvePublicOrigin(req: {
  headers: Headers;
  nextUrl: { origin: string };
}): string {
  const fwdHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || "";
  const rawProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const fwdProto = rawProto === "http" || rawProto === "https" ? rawProto : "https";
  if (isValidHostHeader(fwdHost)) {
    return `${fwdProto}://${fwdHost}`;
  }

  const hostHeader = req.headers.get("host")?.split(",")[0]?.trim() || "";
  if (isValidHostHeader(hostHeader)) {
    const isLocal = hostHeader.startsWith("localhost") || hostHeader.startsWith("127.0.0.1");
    return `${isLocal ? "http" : "https"}://${hostHeader}`;
  }

  if (process.env.NEXT_PUBLIC_APP_URL?.trim()) {
    return process.env.NEXT_PUBLIC_APP_URL.trim().replace(/\/$/, "");
  }

  return req.nextUrl.origin;
}

export async function buildOAuthAuthorizeUrl(params: {
  provider: OAuthProviderKey;
  origin: string;
  state: string;
}): Promise<string> {
  const spec = OAUTH_PROVIDER_SPECS[params.provider];
  const creds = await getOAuthProviderCredentials(params.provider);

  if (!creds.configured) {
    throw new ConfigurationError(
      `${spec.displayName} OAuth App credentials are not configured yet. Add Client ID and Client Secret first.`
    );
  }

  const redirectUri = getOAuthRedirectUri(params.origin, params.provider);
  const url = new URL(spec.authUrl);
  url.searchParams.set("client_id", creds.clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", spec.scopes.join(" "));
  url.searchParams.set("state", params.state);

  if (params.provider === "google") {
    url.searchParams.set("access_type", "offline");
    url.searchParams.set("prompt", "consent");
    url.searchParams.set("include_granted_scopes", "true");
  }

  return url.toString();
}

export async function exchangeOAuthCodeForProfile(params: {
  provider: OAuthProviderKey;
  code: string;
  origin: string;
}): Promise<{
  email: string;
  displayName: string;
  accessToken: string;
  refreshToken: string;
  expiresAtIso: string;
  scope: string;
}> {
  const spec = OAUTH_PROVIDER_SPECS[params.provider];
  const creds = await getOAuthProviderCredentials(params.provider);
  if (!creds.configured) {
    throw new ConfigurationError(`${spec.displayName} OAuth credentials missing.`);
  }

  const redirectUri = getOAuthRedirectUri(params.origin, params.provider);
  const form = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    redirect_uri: redirectUri,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
  };

  if (params.provider === "yahoo") {
    const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  } else {
    form.set("client_id", creds.clientId);
    form.set("client_secret", creds.clientSecret);
  }

  const tokenRes = await fetch(spec.tokenUrl, {
    method: "POST",
    headers,
    body: form.toString(),
    signal: AbortSignal.timeout(15000),
  });

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description ||
        tokenData.error ||
        `OAuth token exchange failed (HTTP ${tokenRes.status})`
    );
  }

  const accessToken = tokenData.access_token;
  const refreshToken = tokenData.refresh_token || "";
  const expiresInSec = Number(tokenData.expires_in) || 3500;
  const expiresAtIso = new Date(Date.now() + expiresInSec * 1000).toISOString();
  const scope = tokenData.scope || spec.scopes.join(" ");

  // Fetch authenticated mailbox profile
  let email = "";
  let displayName = "";

  if (params.provider === "google") {
    const profileRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(12000),
    });
    const profile = (await profileRes.json()) as { email?: string; name?: string };
    email = profile.email || "";
    displayName = profile.name || email.split("@")[0] || "Gmail Sender";
  } else if (params.provider === "microsoft") {
    const profileRes = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(12000),
    });
    const profile = (await profileRes.json()) as {
      mail?: string;
      userPrincipalName?: string;
      displayName?: string;
    };
    email = profile.mail || profile.userPrincipalName || "";
    displayName = profile.displayName || email.split("@")[0] || "Outlook Sender";
  } else if (params.provider === "yahoo") {
    const profileRes = await fetch("https://api.login.yahoo.com/openid/v1/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(12000),
    });
    const profile = (await profileRes.json()) as { email?: string; name?: string };
    email = profile.email || "";
    displayName = profile.name || email.split("@")[0] || "Yahoo Sender";
  }

  if (!email) {
    throw new Error(
      `${spec.displayName} did not return an email address. Ensure 'email' scope is granted.`
    );
  }

  return {
    email,
    displayName,
    accessToken,
    refreshToken,
    expiresAtIso,
    scope,
  };
}

export async function getFreshOAuthAccessToken(account: EmailAccountRecord): Promise<string> {
  const oauthKey = mailProviderToOAuthKey(account.provider);
  if (!oauthKey) {
    throw new Error(`Provider ${account.provider} does not support OAuth2 token refresh.`);
  }

  const expiresMs = account.oauthTokenExpiresAt
    ? new Date(account.oauthTokenExpiresAt).getTime()
    : 0;

  // Return cached access token if valid for at least 90 more seconds
  if (account.oauthAccessToken && expiresMs > Date.now() + 90_000) {
    return account.oauthAccessToken;
  }

  if (!account.oauthRefreshToken) {
    if (account.oauthAccessToken && (!expiresMs || expiresMs > Date.now())) {
      return account.oauthAccessToken;
    }
    throw new Error(
      `OAuth session expired for ${account.email}. Re-connect via 1-Click Sign In on /mail.`
    );
  }

  const spec = OAUTH_PROVIDER_SPECS[oauthKey];
  const creds = await getOAuthProviderCredentials(oauthKey);
  if (!creds.configured) {
    throw new ConfigurationError(`${spec.displayName} OAuth App credentials are missing.`);
  }

  const form = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: account.oauthRefreshToken,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/x-www-form-urlencoded",
  };
  if (oauthKey === "yahoo") {
    const basic = Buffer.from(`${creds.clientId}:${creds.clientSecret}`).toString("base64");
    headers.Authorization = `Basic ${basic}`;
  } else {
    form.set("client_id", creds.clientId);
    form.set("client_secret", creds.clientSecret);
  }

  const res = await fetch(spec.tokenUrl, {
    method: "POST",
    headers,
    body: form.toString(),
    signal: AbortSignal.timeout(15000),
  });

  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token) {
    throw new Error(
      `OAuth token refresh failed for ${account.email}: ${data.error_description || data.error || res.status}. Re-authenticate on /mail.`
    );
  }

  const expiresAtIso = new Date(
    Date.now() + (Number(data.expires_in) || 3500) * 1000
  ).toISOString();

  await updateOAuthTokens({
    id: account.id,
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAtIso,
  });

  return data.access_token;
}

function wrapBase6476(text: string): string {
  const b64 = Buffer.from(text, "utf8").toString("base64");
  return b64.match(/.{1,76}/g)?.join("\r\n") ?? "";
}

function buildRfc2822MultipartEmail(params: {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
}): string {
  const cleanSubject = stripHeaderCrlf(params.subject);
  const encodedSubject = `=?UTF-8?B?${Buffer.from(cleanSubject, "utf8").toString("base64")}?=`;
  const hasHtml = Boolean(params.html && params.html.trim().length > 0);
  const cleanInReplyTo = params.inReplyTo ? stripHeaderCrlf(params.inReplyTo) : "";
  const cleanRefs = (params.references ?? []).map(stripHeaderCrlf).filter(Boolean);

  const baseHeaders = [
    `From: ${stripHeaderCrlf(params.from)}`,
    `To: ${stripHeaderCrlf(params.to)}`,
    `Reply-To: ${stripHeaderCrlf(params.replyTo)}`,
    `Subject: ${encodedSubject}`,
    ...(params.messageId ? [`Message-ID: ${stripHeaderCrlf(params.messageId)}`] : []),
    ...(cleanInReplyTo ? [`In-Reply-To: ${cleanInReplyTo}`] : []),
    ...(cleanRefs.length > 0 ? [`References: ${cleanRefs.join(" ")}`] : []),
    ...(!hasHtml ? [`List-Unsubscribe: <mailto:${stripHeaderCrlf(params.replyTo)}?subject=unsubscribe>`] : []),
    `MIME-Version: 1.0`,
  ];

  let raw: string;
  if (!hasHtml) {
    raw = [
      ...baseHeaders,
      `Content-Type: text/plain; charset="UTF-8"`,
      `Content-Transfer-Encoding: base64`,
      ``,
      wrapBase6476(params.text),
    ].join("\r\n");
  } else {
    const boundary = `leadforge_boundary_${Date.now().toString(36)}`;
    raw = [
      ...baseHeaders,
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      ``,
      `--${boundary}`,
      `Content-Type: text/plain; charset="UTF-8"`,
      `Content-Transfer-Encoding: base64`,
      ``,
      wrapBase6476(params.text),
      ``,
      `--${boundary}`,
      `Content-Type: text/html; charset="UTF-8"`,
      `Content-Transfer-Encoding: base64`,
      ``,
      wrapBase6476(params.html!),
      ``,
      `--${boundary}--`,
    ].join("\r\n");
  }

  return Buffer.from(raw, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function verifyOAuthAccount(account: EmailAccountRecord): Promise<{
  ok: true;
  provider: "smtp";
  message: string;
}> {
  const token = await getFreshOAuthAccessToken(account);

  if (account.provider === "gmail") {
    const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Google OAuth verification failed (HTTP ${res.status}). Re-sign in.`);
    return {
      ok: true,
      provider: "smtp",
      message: `Google Gmail OAuth verified live for ${account.email}!`,
    };
  }

  if (account.provider === "outlook") {
    const res = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Microsoft OAuth verification failed (HTTP ${res.status}). Re-sign in.`);
    return {
      ok: true,
      provider: "smtp",
      message: `Microsoft Outlook OAuth verified live for ${account.email}!`,
    };
  }

  if (account.provider === "yahoo") {
    const res = await fetch("https://api.login.yahoo.com/openid/v1/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error(`Yahoo OAuth verification failed (HTTP ${res.status}). Re-sign in.`);
    return {
      ok: true,
      provider: "smtp",
      message: `Yahoo Mail OAuth verified live for ${account.email}!`,
    };
  }

  throw new Error("Unsupported OAuth mailbox provider.");
}

export async function sendViaOAuthAccount(params: {
  account: EmailAccountRecord;
  to: string;
  subject: string;
  finalText: string;
  finalHtml: string;
  replyTo?: string;
  inReplyTo?: string;
  references?: string[];
}): Promise<{ externalMessageId: string; sender: string }> {
  const { account, to, subject, finalText, finalHtml, inReplyTo, references } = params;
  const accessToken = await getFreshOAuthAccessToken(account);
  const replyTo = stripHeaderCrlf(params.replyTo || account.replyTo || account.email);
  const formattedFrom = formatRfc5322From(account.displayName || "LeadForge Digital", account.email);

  if (account.provider === "gmail") {
    const domain = account.email.split("@")[1] || "gmail.com";
    const generatedRfcMsgId = `<lf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}@${domain}>`;
    const rawMime = buildRfc2822MultipartEmail({
      from: formattedFrom,
      to,
      replyTo,
      subject,
      text: finalText,
      html: finalHtml,
      messageId: generatedRfcMsgId,
      inReplyTo,
      references,
    });

    const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: rawMime }),
      signal: AbortSignal.timeout(15000),
    });

    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok) {
      throw new Error(data.error?.message || `Gmail API send failed (HTTP ${res.status})`);
    }
    // Store the real RFC Message-ID so follow-ups thread accurately via In-Reply-To / References
    return { externalMessageId: generatedRfcMsgId, sender: account.email };
  }

  if (account.provider === "outlook") {
    const hasHtml = Boolean(finalHtml && finalHtml.trim().length > 0);
    // Note: Microsoft Graph rejects non-x-* headers inside internetMessageHeaders with HTTP 400.
    // Omit In-Reply-To/References from internetMessageHeaders so Outlook sends reliably without 400!
    const res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: {
          subject: stripHeaderCrlf(subject),
          body: hasHtml
            ? { contentType: "HTML", content: finalHtml }
            : { contentType: "Text", content: finalText },
          toRecipients: [{ emailAddress: { address: to } }],
          replyTo: [{ emailAddress: { address: replyTo } }],
        },
        saveToSentItems: true,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Microsoft Graph sendMail failed (HTTP ${res.status}): ${errText.slice(0, 220)}`);
    }
    return { externalMessageId: `msgraph_${Date.now()}`, sender: account.email };
  }

  if (account.provider === "yahoo") {
    const creds = await getOAuthProviderCredentials("yahoo");
    const transporter = nodemailer.createTransport({
      host: "smtp.mail.yahoo.com",
      port: 465,
      secure: true,
      auth: {
        type: "OAuth2",
        user: account.email,
        clientId: creds.clientId,
        clientSecret: creds.clientSecret,
        refreshToken: account.oauthRefreshToken,
        accessToken,
      },
    });
    const info = await transporter.sendMail({
      from: formattedFrom,
      to,
      replyTo,
      subject,
      text: finalText,
      ...(finalHtml && finalHtml.trim().length > 0 ? { html: finalHtml } : {}),
      ...(inReplyTo ? { inReplyTo } : {}),
      ...(references && references.length > 0 ? { references: references.join(" ") } : {}),
    });
    return { externalMessageId: info.messageId || `yahoo_${Date.now()}`, sender: account.email };
  }

  throw new Error(`Unsupported OAuth provider: ${account.provider}`);
}
