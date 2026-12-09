import nodemailer from "nodemailer";
import { ConfigurationError } from "./ai-builder";
import { recordMailboxSend, selectMailboxForSend } from "./deliverability";
import { appendSentCopyToImap } from "./imap-sent-sync";
import {
  extractSignatureConfig,
  type EmailAccountRecord,
} from "./mail-accounts";
import { sendViaOAuthAccount, verifyOAuthAccount } from "./oauth-mail";
import { formatRfc5322From, stripHeaderCrlf } from "./security";
import type { EffectiveSettings } from "./settings";
import {
  buildHtmlSignature,
  buildPlainTextSignature,
  hasSignatureContent,
  type SignatureConfig,
} from "./signature";

export interface EmailTrackingOptions {
  openPixelUrl?: string | null;
  clickTrackUrl?: string | null;
  trackedTargetUrl?: string | null;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  settings: EffectiveSettings;
  accountOverride?: EmailAccountRecord | null;
  tracking?: EmailTrackingOptions;
  inReplyTo?: string;
  references?: string[];
  ignoreDailyLimit?: boolean;
  skipSentSync?: boolean;
  plainTextOnly?: boolean;
}

export interface SendEmailResult {
  provider: "resend" | "smtp";
  externalMessageId: string;
  sender: string;
  accountId?: string;
  accountLabel?: string;
}

export interface MailConnectionInput {
  provider: string;
  displayName: string;
  email: string;
  replyTo?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  resendApiKey?: string;
  signature?: SignatureConfig;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Ultra-clean 2-3 line human plain-text signature for Cold Emails (ZERO URLs, ZERO HTML cards)
 * to keep Primary Inbox placement maximal on Gmail and Outlook.
 */
function buildMinimalColdPlainSignature(sig?: SignatureConfig, fallbackCompany?: string): string {
  const name = (sig?.fullName ?? "").trim();
  const company = (sig?.company ?? fallbackCompany ?? "").trim();
  const title = (sig?.title ?? "").trim();
  const lines: string[] = [];
  if (name) lines.push(name);
  if (title && company) lines.push(`${title}, ${company}`);
  else if (company) lines.push(company);
  else if (title) lines.push(title);
  return lines.join("\n");
}

export function buildFinalEmailBodies(
  rawText: string,
  sig?: SignatureConfig,
  tracking?: EmailTrackingOptions,
  options?: { plainTextOnly?: boolean; fallbackCompany?: string }
): {
  finalText: string;
  finalHtml: string;
  finalHtmlWithoutPixel: string;
} {
  let bodyOnly = rawText.trim();
  const plainSig = options?.plainTextOnly
    ? buildMinimalColdPlainSignature(sig, options.fallbackCompany)
    : sig && hasSignatureContent(sig)
      ? buildPlainTextSignature(sig)
      : "";

  if (plainSig && bodyOnly.endsWith(plainSig)) {
    bodyOnly = bodyOnly.slice(0, bodyOnly.length - plainSig.length).trimEnd();
  }

  const finalText = plainSig ? `${bodyOnly}\n\n${options?.plainTextOnly ? "" : "--\n"}${plainSig}` : bodyOnly;

  if (options?.plainTextOnly) {
    return {
      finalText,
      finalHtml: "",
      finalHtmlWithoutPixel: "",
    };
  }

  const normalizedTrackedTarget = (tracking?.trackedTargetUrl ?? "")
    .trim()
    .replace(/\/+$/, "")
    .toLowerCase();

  const escapedBody = escapeHtml(bodyOnly)
    .replace(/(https?:\/\/[^\s<]+)/g, (rawMatch) => {
      // Preserve trailing sentence punctuation outside the anchor
      const punctMatch = rawMatch.match(/[.,;!?)]+$/);
      const trailingPunct = punctMatch ? punctMatch[0] : "";
      const cleanUrl = trailingPunct ? rawMatch.slice(0, -trailingPunct.length) : rawMatch;
      const comparable = cleanUrl.replace(/&amp;/g, "&").replace(/\/+$/, "").toLowerCase();

      const href =
        tracking?.clickTrackUrl &&
        normalizedTrackedTarget &&
        comparable === normalizedTrackedTarget
          ? escapeHtml(tracking.clickTrackUrl)
          : cleanUrl;

      return `<a href="${href}" style="color:#ea580c;text-decoration:underline;font-weight:600;">${cleanUrl}</a>${trailingPunct}`;
    })
    .replace(/\n/g, "<br />");

  const sigHtml =
    sig && sig.includeHtml && hasSignatureContent(sig)
      ? buildHtmlSignature(sig)
      : plainSig
        ? `<div style="margin-top:18px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:13px;color:#4b5563;white-space:pre-line;">${escapeHtml(plainSig)}</div>`
        : "";

  const openPixelHtml = tracking?.openPixelUrl
    ? `<img src="${escapeHtml(tracking.openPixelUrl)}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0;opacity:0;" />`
    : "";

  const finalHtmlWithoutPixel = `<div style="font-family:Inter,system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.65;color:#111827;max-width:620px;">
  <div>${escapedBody}</div>
  ${sigHtml}
</div>`;

  const finalHtml = `<div style="font-family:Inter,system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.65;color:#111827;max-width:620px;">
  <div>${escapedBody}</div>
  ${sigHtml}
  ${openPixelHtml}
</div>`;

  return { finalText, finalHtml, finalHtmlWithoutPixel };
}

export function formatSmtpErrorHelp(provider: string, rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (
    provider === "gmail" &&
    (lower.includes("535") || lower.includes("invalid login") || lower.includes("username and password"))
  ) {
    return `${rawMessage} — Use 1-Click "Continue with Google" OAuth above, OR generate a 16-character Google App Password (normal Gmail password is blocked by Google SMTP).`;
  }
  if (provider === "yahoo" && (lower.includes("535") || lower.includes("auth") || lower.includes("login"))) {
    return `${rawMessage} — Use 1-Click "Continue with Yahoo" OAuth above, OR generate a Yahoo App Password from Account Security.`;
  }
  if (provider === "hostinger" && (lower.includes("535") || lower.includes("auth") || lower.includes("econnrefused"))) {
    return `${rawMessage} — Check 3 things in Hostinger hPanel -> Emails: (1) Use the mailbox password for ${provider} (NOT your hPanel login password), (2) If your plan uses Titan Email, change SMTP Host to smtp.titan.email (Port 465 SSL), (3) Ensure IMAP/SMTP third-party access is enabled and the mailbox exists.`;
  }
  if (provider === "outlook" && (lower.includes("535") || lower.includes("auth"))) {
    return `${rawMessage} — Use 1-Click "Continue with Microsoft Outlook" OAuth above, OR enable Authenticated SMTP on Port 587 STARTTLS.`;
  }
  return rawMessage;
}

function createSmtpTransporter(conn: MailConnectionInput) {
  const host = (conn.smtpHost ?? "").trim();
  const port = Number(conn.smtpPort) || 465;
  const secure = conn.smtpSecure ?? port === 465;
  const user = (conn.smtpUser ?? conn.email).trim();
  const pass = (conn.smtpPass ?? "").trim();

  if (!host || !user || !pass) {
    throw new ConfigurationError(
      "Incomplete SMTP settings. Provide SMTP Host, Username/Email, and Password."
    );
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 12000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

export async function verifyMailConnection(
  conn: MailConnectionInput,
  storedAccount?: EmailAccountRecord | null
): Promise<{
  ok: true;
  provider: "resend" | "smtp";
  message: string;
}> {
  if (storedAccount?.authType === "oauth2") {
    return verifyOAuthAccount(storedAccount);
  }

  if (conn.provider === "resend") {
    const apiKey = (conn.resendApiKey ?? "").trim();
    if (!apiKey) {
      throw new ConfigurationError("Resend API Key is required.");
    }
    const res = await fetch("https://api.resend.com/domains", {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Resend API verification failed (HTTP ${res.status}): ${errBody.slice(0, 180)}`);
    }
    return {
      ok: true,
      provider: "resend",
      message: `Resend API key verified! Ready to send from ${conn.email}.`,
    };
  }

  try {
    const transporter = createSmtpTransporter(conn);
    await transporter.verify();
    return {
      ok: true,
      provider: "smtp",
      message: `SMTP login & TLS handshake verified on ${conn.smtpHost}:${conn.smtpPort} (${conn.email}).`,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : "SMTP connection failed";
    throw new Error(formatSmtpErrorHelp(conn.provider, raw));
  }
}

function normalizeRfcMessageId(raw?: string | null): string | undefined {
  const s = stripHeaderCrlf(raw ?? "");
  if (!s) return undefined;
  if (s.startsWith("<") && s.endsWith(">") && s.includes("@")) return s;
  if (s.includes("@")) return `<${s.replace(/^<+|>+$/g, "")}>`;
  // Resend returns UUIDs with hyphens (36 chars); Gmail hex IDs (16 chars without hyphens) must NOT be turned into @resend.dev!
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) {
    return `<${s}@resend.dev>`;
  }
  return undefined;
}

export async function sendViaConnection(params: {
  conn: MailConnectionInput;
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  storedAccount?: EmailAccountRecord | null;
  tracking?: EmailTrackingOptions;
  inReplyTo?: string;
  references?: string[];
  skipSentSync?: boolean;
  plainTextOnly?: boolean;
}): Promise<SendEmailResult> {
  const { conn, to, subject, text, storedAccount, tracking, skipSentSync, plainTextOnly } = params;
  const inReplyTo = normalizeRfcMessageId(params.inReplyTo);
  const references = (params.references ?? [])
    .map((id) => normalizeRfcMessageId(id))
    .filter((id): id is string => Boolean(id));

  const { finalText, finalHtml, finalHtmlWithoutPixel } = buildFinalEmailBodies(
    text,
    conn.signature,
    plainTextOnly ? undefined : tracking,
    { plainTextOnly, fallbackCompany: conn.displayName }
  );

  if (storedAccount?.authType === "oauth2") {
    const res = await sendViaOAuthAccount({
      account: storedAccount,
      to,
      subject,
      finalText,
      finalHtml,
      replyTo: params.replyTo,
      inReplyTo,
      references,
    });
    return {
      provider: "smtp",
      externalMessageId: res.externalMessageId,
      sender: res.sender,
      accountId: storedAccount.id,
      accountLabel: storedAccount.label,
    };
  }

  const fromAddress = stripHeaderCrlf(conn.email);
  if (!fromAddress) {
    throw new ConfigurationError("Sender email address is required.");
  }

  const displayName = stripHeaderCrlf(conn.displayName || "LeadForge Digital");
  const formattedFrom = formatRfc5322From(displayName, fromAddress);
  const replyTo = stripHeaderCrlf(params.replyTo || conn.replyTo || fromAddress);
  const cleanSubject = stripHeaderCrlf(subject);
  const listUnsubHeader = plainTextOnly ? `<mailto:${replyTo}?subject=unsubscribe>` : undefined;

  if (conn.provider === "resend") {
    const apiKey = (conn.resendApiKey ?? "").trim();
    if (!apiKey) {
      throw new ConfigurationError("Resend API Key is missing for this mailbox.");
    }
    const threadHeaders: Record<string, string> = {};
    if (inReplyTo) threadHeaders["In-Reply-To"] = inReplyTo;
    if (references.length > 0) threadHeaders["References"] = references.join(" ");
    if (listUnsubHeader) threadHeaders["List-Unsubscribe"] = listUnsubHeader;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: formattedFrom,
        to: [to],
        subject: cleanSubject,
        text: finalText,
        ...(plainTextOnly || !finalHtml ? {} : { html: finalHtml }),
        reply_to: replyTo,
        ...(Object.keys(threadHeaders).length > 0 ? { headers: threadHeaders } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });

    const payload = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) {
      throw new Error(payload.message ?? `Resend API returned HTTP ${res.status}`);
    }

    return {
      provider: "resend",
      externalMessageId: payload.id ?? `resend_${Date.now()}`,
      sender: fromAddress,
      accountId: storedAccount?.id,
      accountLabel: storedAccount?.label,
    };
  }

  try {
    const transporter = createSmtpTransporter(conn);
    const info = await transporter.sendMail({
      from: formattedFrom,
      to,
      replyTo,
      subject: cleanSubject,
      text: finalText,
      ...(plainTextOnly || !finalHtml ? {} : { html: finalHtml }),
      ...(inReplyTo ? { inReplyTo } : {}),
      ...(references.length > 0 ? { references: references.join(" ") } : {}),
      ...(listUnsubHeader ? { headers: { "List-Unsubscribe": listUnsubHeader } } : {}),
    });

    // Save a clean copy into Hostinger/Titan/Zoho IMAP Sent folder
    // unless skipSentSync is set (e.g., internal hot-lead alerts to yourself)
    if (!skipSentSync) {
      await appendSentCopyToImap({
        provider: conn.provider,
        smtpHost: conn.smtpHost,
        smtpUser: conn.smtpUser ?? conn.email,
        smtpPass: conn.smtpPass,
        from: formattedFrom,
        to,
        replyTo,
        subject,
        text: finalText,
        ...(plainTextOnly || !finalHtmlWithoutPixel ? {} : { html: finalHtmlWithoutPixel }),
        messageId: info.messageId,
        inReplyTo,
        references,
      }).catch(() => {});
    }

    return {
      provider: "smtp",
      externalMessageId: info.messageId ?? `smtp_${Date.now()}`,
      sender: fromAddress,
      accountId: storedAccount?.id,
      accountLabel: storedAccount?.label,
    };
  } catch (err) {
    const raw = err instanceof Error ? err.message : "SMTP send failed";
    throw new Error(formatSmtpErrorHelp(conn.provider, raw));
  }
}

export async function sendTransactionalEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const {
    to,
    subject,
    text,
    replyTo,
    settings,
    accountOverride,
    tracking,
    inReplyTo,
    references,
    ignoreDailyLimit,
    skipSentSync,
    plainTextOnly,
  } = input;

  let activeAccount: EmailAccountRecord | null = accountOverride ?? null;
  if (accountOverride === undefined) {
    const selection = await selectMailboxForSend({
      enableRotation: settings.enableMailboxRotation,
      ignoreDailyLimit,
    });
    if (selection.allLimitReached) {
      throw new ConfigurationError(
        selection.limitMessage || "Daily safe sending cap reached for connected mailboxes.",
        429
      );
    }
    activeAccount = selection.account;
  }

  if (activeAccount) {
    const result = await sendViaConnection({
      storedAccount: activeAccount,
      conn: {
        provider: activeAccount.provider,
        displayName: activeAccount.displayName,
        email: activeAccount.email,
        replyTo: activeAccount.replyTo || undefined,
        smtpHost: activeAccount.smtpHost,
        smtpPort: activeAccount.smtpPort,
        smtpSecure: activeAccount.smtpSecure,
        smtpUser: activeAccount.smtpUser || activeAccount.email,
        smtpPass: activeAccount.smtpPass,
        resendApiKey: activeAccount.resendApiKey,
        signature: extractSignatureConfig(activeAccount),
      },
      to,
      subject,
      text,
      replyTo,
      tracking,
      inReplyTo,
      references,
      skipSentSync,
      plainTextOnly,
    });
    if (!ignoreDailyLimit) {
      await recordMailboxSend(activeAccount.id).catch(() => {});
    }
    return result;
  }

  const fromAddress = settings.fromEmail || settings.smtpUser;
  if (!fromAddress) {
    throw new ConfigurationError(
      "No mailbox attached. Open Mailboxes (/mail) to connect Gmail, Outlook, Yahoo, Hostinger, Resend, or Custom SMTP."
    );
  }

  if (settings.resendApiKey) {
    return sendViaConnection({
      conn: {
        provider: "resend",
        displayName: settings.agencyName || "LeadForge Digital",
        email: fromAddress,
        resendApiKey: settings.resendApiKey,
      },
      to,
      subject,
      text,
      replyTo,
      tracking,
      inReplyTo,
      references,
      skipSentSync,
      plainTextOnly,
    });
  }

  if (settings.smtpHost && settings.smtpUser && settings.smtpPass) {
    return sendViaConnection({
      conn: {
        provider: "custom_smtp",
        displayName: settings.agencyName || "LeadForge Digital",
        email: fromAddress,
        smtpHost: settings.smtpHost,
        smtpPort: settings.smtpPort || 587,
        smtpSecure: (settings.smtpPort || 587) === 465,
        smtpUser: settings.smtpUser,
        smtpPass: settings.smtpPass,
      },
      to,
      subject,
      text,
      replyTo,
      tracking,
      inReplyTo,
      references,
      skipSentSync,
      plainTextOnly,
    });
  }

  throw new ConfigurationError(
    "No email delivery provider configured. Open Mailboxes (/mail) to attach Gmail, Outlook, Yahoo, Hostinger, Resend, or Custom SMTP."
  );
}
