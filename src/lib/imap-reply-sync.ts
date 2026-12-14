import tls from "node:tls";
import { generateSalesAgentReply } from "./ai-builder";
import { sendHotLeadAlertEmail } from "./alerts";
import { getLeadContactMetaById } from "./contact-name";
import { recordMailboxBounce } from "./deliverability";
import { getLeadTrackingSummary } from "./email-tracking";
import { resolveImapHostForReplySync } from "./imap-sent-sync";
import { serializeLead } from "./lead-serializer";
import { normalizeOfferTrack, resolveLeadCountry } from "./offer-country";
import { listEmailAccounts } from "./mail-accounts";
import { prisma } from "./prisma";
import { emitActivityLog, emitRealtimeEvent } from "./realtime";
import { getEffectiveSettings, type EffectiveSettings } from "./settings";
import { syncLeadToSheetsWebhook } from "./sheets-sync";
import {
  safeJsonParse,
  type EmailThreadDTO,
  type LeadDTO,
  type ReviewSnippet,
  type SalesIntent,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatImapDate(d: Date): string {
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}-${d.getUTCFullYear()}`;
}

function escapeImapString(val: string): string {
  return val.replace(/[\r\n\0]+/g, "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

class ImapReadClient {
  private socket: tls.TLSSocket;
  private rawBuf = Buffer.alloc(0);
  private dataListeners: Array<() => void> = [];
  private closed = false;

  constructor(host: string, port = 993) {
    this.socket = tls.connect({
      host,
      port,
      servername: host,
      rejectUnauthorized: true,
    });

    this.socket.on("data", (chunk: Buffer) => {
      this.rawBuf = Buffer.concat([this.rawBuf, chunk]);
      const listeners = this.dataListeners.splice(0, this.dataListeners.length);
      for (const fn of listeners) fn();
    });

    this.socket.on("close", () => {
      this.closed = true;
      const listeners = this.dataListeners.splice(0, this.dataListeners.length);
      for (const fn of listeners) fn();
    });

    this.socket.on("error", () => {
      this.closed = true;
      const listeners = this.dataListeners.splice(0, this.dataListeners.length);
      for (const fn of listeners) fn();
    });
  }

  private waitForMoreData(timeoutMs: number): Promise<void> {
    if (this.closed) return Promise.reject(new Error("IMAP connection closed"));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error("IMAP read timeout"));
      }, timeoutMs);

      this.dataListeners.push(() => {
        clearTimeout(timer);
        if (this.closed && this.rawBuf.length === 0) {
          reject(new Error("IMAP connection closed"));
        } else {
          resolve();
        }
      });
    });
  }

  private findTaggedLineEnd(tag: string): { endIdx: number; status: "OK" | "NO" | "BAD" } | null {
    const latin = this.rawBuf.toString("latin1");
    const escapedTag = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    // Match tagged completion line strictly at line start and ending with \r\n
    const rx = new RegExp(`(?:^|\\r\\n)(${escapedTag} (OK|NO|BAD)[^\\r\\n]*\\r\\n)`, "g");
    let lastMatch: RegExpExecArray | null = null;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(latin)) !== null) {
      lastMatch = m;
    }
    if (!lastMatch) return null;
    const endIdx = lastMatch.index + lastMatch[0].length;
    const status = (lastMatch[2] as "OK" | "NO" | "BAD") || "OK";
    return { endIdx, status };
  }

  async readCommandResponseBuffer(tag: string, timeoutMs = 8000): Promise<Buffer> {
    const start = Date.now();
    while (true) {
      const found = this.findTaggedLineEnd(tag);
      if (found) {
        const sliceBuf = this.rawBuf.subarray(0, found.endIdx);
        this.rawBuf = this.rawBuf.subarray(found.endIdx);
        if (found.status === "NO" || found.status === "BAD") {
          throw new Error(
            `IMAP command failed (${tag}): ${sliceBuf.toString("utf8").slice(-220)}`
          );
        }
        return sliceBuf;
      }

      if (Date.now() - start > timeoutMs) {
        throw new Error(`IMAP timeout (${tag})`);
      }
      await this.waitForMoreData(Math.max(500, timeoutMs - (Date.now() - start)));
    }
  }

  async waitForGreeting(timeoutMs = 5000): Promise<void> {
    const start = Date.now();
    while (true) {
      const idx = this.rawBuf.indexOf("\r\n");
      if (idx !== -1) {
        const line = this.rawBuf.subarray(0, idx).toString("utf8");
        this.rawBuf = this.rawBuf.subarray(idx + 2);
        if (!line.startsWith("* OK") && !line.startsWith("* PREAUTH")) {
          throw new Error(`Unexpected IMAP greeting: ${line}`);
        }
        return;
      }
      if (Date.now() - start > timeoutMs) throw new Error("IMAP greeting timeout");
      await this.waitForMoreData(Math.max(500, timeoutMs - (Date.now() - start)));
    }
  }

  async command(tag: string, cmd: string, timeoutMs = 8000): Promise<string> {
    const buf = await this.commandBuffer(tag, cmd, timeoutMs);
    return buf.toString("utf8");
  }

  async commandBuffer(tag: string, cmd: string, timeoutMs = 8000): Promise<Buffer> {
    this.socket.write(`${tag} ${cmd}\r\n`);
    return this.readCommandResponseBuffer(tag, timeoutMs);
  }

  close(): void {
    try {
      if (!this.closed) this.socket.write("Z999 LOGOUT\r\n");
    } catch {
      // Ignore
    }
    try {
      this.socket.end();
      this.socket.destroy();
    } catch {
      // Ignore
    }
  }
}

function extractEmailAddress(headerVal: string): string | null {
  const angleMatch = headerVal.match(/<([^<>\s]+@[^<>\s]+)>/);
  const raw = angleMatch
    ? angleMatch[1]
    : headerVal.match(/([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i)?.[1];
  return raw ? raw.trim().toLowerCase() : null;
}

function extractAllMessageIds(headerVal: string): string[] {
  const matches = headerVal.match(/<[^<>\s]+@[^<>\s]+>/g) ?? [];
  return matches.map((m) => m.trim().toLowerCase());
}

function decodeMimeWord(str: string): string {
  return str.replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_m, _cs, enc, data) => {
    try {
      if (enc.toUpperCase() === "B") {
        return Buffer.from(data, "base64").toString("utf8");
      }
      const qp = data
        .replace(/_/g, " ")
        .replace(/=([0-9A-F]{2})/gi, (_: string, hex: string) =>
          String.fromCharCode(parseInt(hex, 16))
        );
      return Buffer.from(qp, "latin1").toString("utf8");
    } catch {
      return data;
    }
  });
}

function decodeQuotedPrintableUtf8(input: string): string {
  const joined = input.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let i = 0; i < joined.length; i++) {
    if (
      joined[i] === "=" &&
      i + 2 < joined.length &&
      /^[0-9A-F]{2}$/i.test(joined.slice(i + 1, i + 3))
    ) {
      bytes.push(parseInt(joined.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const code = joined.charCodeAt(i);
      if (code < 0x80) {
        bytes.push(code);
      } else {
        for (const b of Buffer.from(joined[i], "utf8")) bytes.push(b);
      }
    }
  }
  return Buffer.from(bytes).toString("utf8");
}

function cleanInboundBody(rawText: string, topEncoding?: string): string {
  let text = rawText;
  const topEnc = (topEncoding ?? "").toLowerCase();

  // Extract first text/plain section if raw MIME multipart is present
  const plainMatch = text.match(
    /Content-Type:\s*text\/plain[^\r\n]*\r?\n([\s\S]*?)\r?\n\r?\n([\s\S]*?)(?:\r?\n--[A-Za-z0-9_.'()+,-/:=? ]{6,}|$)/i
  );
  if (plainMatch) {
    const partHeaders = (plainMatch[1] ?? "").toLowerCase();
    let part = plainMatch[2] ?? "";
    if (partHeaders.includes("base64")) {
      try {
        part = Buffer.from(part.replace(/\s+/g, ""), "base64").toString("utf8");
      } catch {
        // keep as-is
      }
    } else if (partHeaders.includes("quoted-printable") || /=[0-9A-F]{2}/i.test(part)) {
      part = decodeQuotedPrintableUtf8(part);
    }
    text = part;
  } else {
    if (topEnc.includes("base64")) {
      try {
        text = Buffer.from(text.replace(/\s+/g, ""), "base64").toString("utf8");
      } catch {
        // keep as-is
      }
    } else if (topEnc.includes("quoted-printable") || /=(?:\r?\n|[0-9A-F]{2})/.test(text)) {
      text = decodeQuotedPrintableUtf8(text);
    }
    text = text
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ");
  }

  // Trim quoted email thread history ("On Mon, ... wrote:", "From:", "> ...")
  const cutMarkers = [
    /\r?\nOn\s.+wrote:\s*\r?\n/i,
    /\r?\n-{2,}\s*Original Message\s*-{2,}/i,
    /\r?\nFrom:\s+[^\r\n]+@[^\r\n]+/i,
  ];
  for (const re of cutMarkers) {
    const idx = text.search(re);
    if (idx > 0) {
      text = text.slice(0, idx);
    }
  }

  const cleanLines = text
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith(">"))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return cleanLines.slice(0, 4000) || rawText.trim().slice(0, 2000);
}

/**
 * Extracts byte-accurate IMAP literals {N}\r\n<N bytes> from a FETCH response buffer
 * so multi-byte UTF-8 chars (emojis, £, —, ’) never shift offsets or leak IMAP framing.
 */
function extractImapLiteralBytes(buf: Buffer, sectionRegex: RegExp): string {
  const latin = buf.toString("latin1");
  const m = sectionRegex.exec(latin);
  if (!m) return "";
  const declaredBytes = Number(m[1]) || 0;
  const startByte = m.index + m[0].length;
  if (declaredBytes > 0 && startByte + declaredBytes <= buf.length) {
    return buf.subarray(startByte, startByte + declaredBytes).toString("utf8");
  }
  return buf.subarray(startByte).toString("utf8");
}

function parseHeadersAndBodyFromFetchBuffer(fetchBuf: Buffer): {
  from: string;
  subject: string;
  messageId: string;
  inReplyTo: string;
  references: string;
  autoSubmitted: string;
  xAutoreply: string;
  precedence: string;
  contentTransferEncoding: string;
  rawBody: string;
  body: string;
} {
  const rawHeaders = extractImapLiteralBytes(
    fetchBuf,
    /BODY\[HEADER\.FIELDS[^\]]*\]\s+\{(\d+)\}\r\n/i
  );
  const rawBody = extractImapLiteralBytes(fetchBuf, /BODY\[TEXT\]\s+\{(\d+)\}\r\n/i);

  // Unfold RFC 5322 folded headers
  const unfolded = rawHeaders.replace(/\r?\n[ \t]+/g, " ");
  const getHeader = (name: string): string => {
    const re = new RegExp(`^${name}:\\s*(.*)$`, "im");
    const m = unfolded.match(re);
    return m ? decodeMimeWord(m[1].trim()) : "";
  };

  const cte = getHeader("Content-Transfer-Encoding");

  return {
    from: getHeader("From"),
    subject: getHeader("Subject"),
    messageId: getHeader("Message-ID"),
    inReplyTo: getHeader("In-Reply-To"),
    references: getHeader("References"),
    autoSubmitted: getHeader("Auto-Submitted"),
    xAutoreply: getHeader("X-Autoreply") || getHeader("X-Autorespond"),
    precedence: getHeader("Precedence"),
    contentTransferEncoding: cte,
    rawBody,
    body: cleanInboundBody(rawBody, cte),
  };
}

function isBounceNotification(params: { senderEmail: string; subject: string }): boolean {
  const s = params.senderEmail.toLowerCase();
  if (
    s.startsWith("mailer-daemon@") ||
    s.startsWith("mail-daemon@") ||
    s.startsWith("postmaster@") ||
    s.startsWith("bounce")
  ) {
    return true;
  }
  return /\b(delivery status notification|undeliverable|mail delivery failed|delivery has failed|returned mail|failure notice|address not found|message not delivered)\b/i.test(
    params.subject
  );
}

function isOofOrSystemAutoAck(params: {
  senderEmail: string;
  subject: string;
  autoSubmitted: string;
  xAutoreply: string;
  precedence: string;
  ownEmail: string;
}): boolean {
  const { senderEmail, subject, autoSubmitted, xAutoreply, precedence, ownEmail } = params;
  const s = senderEmail.toLowerCase();
  if (s === ownEmail.toLowerCase()) return true;
  if (
    s.startsWith("no-reply@") ||
    s.startsWith("noreply@") ||
    s.startsWith("do-not-reply@") ||
    s.startsWith("donotreply@") ||
    s.startsWith("autoresponder@")
  ) {
    return true;
  }
  if (autoSubmitted && autoSubmitted.toLowerCase() !== "no") return true;
  if (xAutoreply && xAutoreply.trim().length > 0) return true;
  if (/\b(auto_reply|bulk|junk)\b/i.test(precedence)) return true;
  if (
    /\b(out of office|automatic reply|auto-reply|auto reply|ooo:|on vacation|away from (?:the )?office|we received your message|thank you for contacting)\b/i.test(
      subject
    )
  ) {
    return true;
  }
  return false;
}

function isExplicitOptOutReply(subject: string, body: string): boolean {
  return /\b(unsubscribe|remove me|take me off|stop emailing|do not contact|opt out|not interested|no thanks)\b/i.test(
    `${subject} ${body}`
  );
}

function extractBouncedRecipientFromBody(
  rawBody: string,
  knownEmails: Iterable<string>
): string | null {
  const rfcMatch = rawBody.match(
    /(?:Final-Recipient|Original-Recipient|X-Failed-Recipients):\s*(?:rfc822;\s*)?([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i
  );
  if (rfcMatch?.[1]) {
    return rfcMatch[1].trim().toLowerCase();
  }
  const lowerBody = rawBody.toLowerCase();
  for (const candidate of knownEmails) {
    if (lowerBody.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

export interface ImapReplySyncSummary {
  checkedAccounts: number;
  newReplies: number;
  bouncesDetected: number;
  updatedLeads: LeadDTO[];
  warnings: string[];
}

export async function syncAllImapReplies(
  settingsArg?: EffectiveSettings
): Promise<ImapReplySyncSummary> {
  const settings = settingsArg ?? (await getEffectiveSettings());
  const accounts = await listEmailAccounts();

  // Build candidate SMTP accounts that have IMAP credentials (now supports Hostinger, Titan, Gmail SMTP, Outlook, Zoho, Yahoo, iCloud!)
  const imapAccounts = accounts
    .map((acc) => ({
      acc,
      imapHost:
        acc.authType === "smtp" && (acc.smtpUser || acc.email) && acc.smtpPass
          ? resolveImapHostForReplySync(acc.provider, acc.smtpHost)
          : null,
    }))
    .filter((item): item is { acc: (typeof accounts)[number]; imapHost: string } =>
      Boolean(item.imapHost)
    );

  // Also fallback to legacy settings SMTP if no EmailAccount matched
  if (
    imapAccounts.length === 0 &&
    settings.smtpHost &&
    settings.smtpUser &&
    settings.smtpPass
  ) {
    const inferredProvider = settings.smtpHost.toLowerCase().includes("hostinger")
      ? "hostinger"
      : "custom_smtp";
    const fallbackHost = resolveImapHostForReplySync(inferredProvider, settings.smtpHost);
    if (fallbackHost) {
      imapAccounts.push({
        imapHost: fallbackHost,
        acc: {
          id: "settings-smtp",
          label: settings.agencyName,
          provider: inferredProvider,
          authType: "smtp",
          displayName: settings.agencyName,
          email: settings.fromEmail || settings.smtpUser,
          replyTo: settings.fromEmail || settings.smtpUser,
          smtpHost: settings.smtpHost,
          smtpPort: settings.smtpPort,
          smtpSecure: settings.smtpPort === 465,
          smtpUser: settings.smtpUser,
          smtpPass: settings.smtpPass,
          resendApiKey: "",
          oauthAccessToken: "",
          oauthRefreshToken: "",
          oauthTokenExpiresAt: null,
          oauthScope: "",
          sigFullName: "",
          sigTitle: "",
          sigCompany: "",
          sigPhone: "",
          sigWebsite: "",
          sigLinkedin: "",
          sigCustomNote: "",
          sigIncludeHtml: true,
          isDefault: true,
          isVerified: true,
          dailyLimit: 40,
          sentToday: 0,
          sentTodayDate: "",
          rotationEnabled: true,
          warmupEnabled: false,
          warmupStartedAt: null,
          totalSentAllTime: 0,
          totalBounced: 0,
          autoPausedReason: null,
          lastVerifiedAt: null,
          lastError: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      });
    }
  }

  if (imapAccounts.length === 0) {
    return {
      checkedAccounts: 0,
      newReplies: 0,
      bouncesDetected: 0,
      updatedLeads: [],
      warnings: [
        "No SMTP/IMAP mailbox with login credentials found. Connect Hostinger, Gmail SMTP, or Custom SMTP in /mail to auto-sync replies.",
      ],
    };
  }

  // Omit heavy generatedHtml & proposalJson when loading emailed leads for matching!
  const allEmailedLeads = await prisma.lead.findMany({
    where: {
      OR: [
        { emailStatus: { not: "NOT_SENT" } },
        { emails: { some: { direction: "OUTBOUND" } } },
      ],
    },
    select: {
      id: true,
      businessName: true,
      category: true,
      city: true,
      address: true,
      phone: true,
      rating: true,
      reviewCount: true,
      reviewsSummary: true,
      existingWebsite: true,
      extractedEmail: true,
      businessDescription: true,
      scrapedPageTitle: true,
      scrapedMetaDescription: true,
      websitePainPoints: true,
      websiteStatus: true,
      demoUrl: true,
      emailStatus: true,
      pipelineStage: true,
      offerType: true,
      targetCountry: true,
      bouncedAt: true,
      emails: { orderBy: { createdAt: "asc" } },
    },
  });

  const leadByEmail = new Map<string, (typeof allEmailedLeads)[number]>();
  const leadByMessageId = new Map<string, (typeof allEmailedLeads)[number]>();

  for (const lead of allEmailedLeads) {
    if (lead.extractedEmail) {
      leadByEmail.set(lead.extractedEmail.trim().toLowerCase(), lead);
    }
    for (const em of lead.emails) {
      if (em.direction === "OUTBOUND") {
        if (em.recipient) {
          leadByEmail.set(em.recipient.trim().toLowerCase(), lead);
        }
        if (em.externalMessageId) {
          const normId = em.externalMessageId.trim().toLowerCase();
          leadByMessageId.set(normId, lead);
          if (!normId.startsWith("<")) {
            leadByMessageId.set(`<${normId}>`, lead);
          }
        }
      }
    }
  }

  let checkedAccounts = 0;
  let newReplies = 0;
  let bouncesDetected = 0;
  const updatedLeads: LeadDTO[] = [];
  const warnings: string[] = [];

  if (leadByEmail.size === 0) {
    return {
      checkedAccounts: imapAccounts.length,
      newReplies: 0,
      bouncesDetected: 0,
      updatedLeads: [],
      warnings: [],
    };
  }

  const sinceDate = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const sinceStr = formatImapDate(sinceDate);

  for (const { acc, imapHost } of imapAccounts) {
    let client: ImapReadClient | null = null;
    try {
      client = new ImapReadClient(imapHost, 993);
      await client.waitForGreeting(4500);
      const user = (acc.smtpUser || acc.email).trim();
      await client.command(
        "I001",
        `LOGIN "${escapeImapString(user)}" "${escapeImapString(acc.smtpPass)}"`,
        5000
      );
      checkedAccounts++;

      await client.command("I002", 'SELECT "INBOX"', 5000);
      const searchResp = await client.command("I003", `SEARCH SINCE ${sinceStr}`, 5000);
      const searchLine = searchResp
        .split(/\r?\n/)
        .find((l) => l.toUpperCase().startsWith("* SEARCH"));

      const ids = searchLine
        ? searchLine
            .replace(/^\*\s*SEARCH\s*/i, "")
            .trim()
            .split(/\s+/)
            .filter((x) => /^\d+$/.test(x))
        : [];

      // Scan latest 40 messages newest-first
      const recentIds = ids.slice(-40).reverse();
      let tagSeq = 10;

      for (const seqId of recentIds) {
        tagSeq++;
        const tag = `F${tagSeq}`;
        const fetchBuf = await client.commandBuffer(
          tag,
          `FETCH ${seqId} (BODY.PEEK[HEADER.FIELDS (FROM SUBJECT MESSAGE-ID IN-REPLY-TO REFERENCES AUTO-SUBMITTED X-AUTOREPLY X-AUTORESPOND PRECEDENCE CONTENT-TRANSFER-ENCODING DATE)] BODY.PEEK[TEXT])`,
          5000
        );

        const parsedMsg = parseHeadersAndBodyFromFetchBuffer(fetchBuf);
        const senderEmail = extractEmailAddress(parsedMsg.from);
        if (!senderEmail) continue;

        // 1. REAL HARD-BOUNCE DETECTION — permanently stops Steps 2-4 to dead addresses!
        if (isBounceNotification({ senderEmail, subject: parsedMsg.subject })) {
          const bouncedAddr = extractBouncedRecipientFromBody(
            parsedMsg.rawBody || parsedMsg.body,
            leadByEmail.keys()
          );
          const bouncedLead = bouncedAddr ? leadByEmail.get(bouncedAddr) : null;
          if (bouncedLead && !bouncedLead.bouncedAt && bouncedLead.emailStatus !== "BOUNCED") {
            const updatedBounced = await prisma.lead.update({
              where: { id: bouncedLead.id },
              data: {
                emailStatus: "BOUNCED",
                bouncedAt: new Date(),
                sequencePaused: true,
                followUpDueAt: null,
              },
              include: { emails: { orderBy: { createdAt: "asc" } } },
            });
            bouncedLead.bouncedAt = updatedBounced.bouncedAt;
            bouncedLead.emailStatus = "BOUNCED";
            bouncesDetected++;
            const breaker = await recordMailboxBounce(acc.id).catch(() => ({
              paused: false,
              bounceRatePct: 0,
              reason: undefined,
            }));
            const dto = serializeLead(updatedBounced, { includeHtml: false });
            updatedLeads.push(dto);
            emitRealtimeEvent({ type: "lead:updated", lead: dto });
            emitActivityLog({
              stage: 8,
              level: "warning",
              leadId: dto.id,
              message: `Hard Bounce detected for ${dto.businessName} (${bouncedAddr}) — follow-up sequence stopped.${breaker.paused && breaker.reason ? ` ⚠️ Mailbox ${acc.email} AUTO-PAUSED: ${breaker.reason}` : ""}`,
            });
          }
          continue;
        }

        // 2. Skip Out-of-Office & system auto-acks
        if (
          isOofOrSystemAutoAck({
            senderEmail,
            subject: parsedMsg.subject,
            autoSubmitted: parsedMsg.autoSubmitted,
            xAutoreply: parsedMsg.xAutoreply,
            precedence: parsedMsg.precedence,
            ownEmail: acc.email,
          })
        ) {
          continue;
        }

        // 3. Match lead by Sender Email OR by In-Reply-To / References Message-ID (catches replies from alternate owner emails!)
        let matchedLead = leadByEmail.get(senderEmail) ?? null;
        if (!matchedLead) {
          const refIds = [
            ...extractAllMessageIds(parsedMsg.inReplyTo),
            ...extractAllMessageIds(parsedMsg.references),
          ];
          for (const refId of refIds) {
            const hit = leadByMessageId.get(refId);
            if (hit) {
              matchedLead = hit;
              break;
            }
          }
        }
        if (!matchedLead) continue;

        // Deduplicate by Message-ID or matching inbound subject + body prefix
        const cleanMsgId = parsedMsg.messageId.trim();
        const bodySnippet = parsedMsg.body.slice(0, 140).trim();
        const alreadyRecorded = matchedLead.emails.some(
          (e) =>
            e.direction === "INBOUND" &&
            ((cleanMsgId && e.externalMessageId === cleanMsgId) ||
              (e.subject === parsedMsg.subject && e.body.slice(0, 140).trim() === bodySnippet))
        );
        if (alreadyRecorded) continue;

        // Record genuine client reply in EmailThread
        const inboundRecord = await prisma.emailThread.create({
          data: {
            leadId: matchedLead.id,
            direction: "INBOUND",
            messageType: "CLIENT_REPLY",
            sender: senderEmail,
            recipient: acc.email,
            subject: parsedMsg.subject || `Re: ${matchedLead.businessName}`,
            body: parsedMsg.body || "(Empty reply body)",
            provider: "imap",
            externalMessageId: cleanMsgId || `imap_${Date.now()}_${seqId}`,
          },
        });
        matchedLead.emails.push(inboundRecord);

        const [meta, tSummary] = await Promise.all([
          getLeadContactMetaById(matchedLead.id).catch(() => null),
          getLeadTrackingSummary(matchedLead.id).catch(() => null),
        ]);

        // Handle explicit opt-out / unsubscribe immediately without pitching or firing hot alert!
        if (isExplicitOptOutReply(parsedMsg.subject, parsedMsg.body)) {
          await prisma.emailThread.update({
            where: { id: inboundRecord.id },
            data: { aiIntent: "NOT_INTERESTED" },
          });
          const unsubLead = await prisma.lead.update({
            where: { id: matchedLead.id },
            data: {
              replied: true,
              emailStatus: "UNSUBSCRIBED",
              unsubscribedAt: new Date(),
              sequencePaused: true,
              followUpDueAt: null,
              draftReplySubject: null,
              draftReplyBody: null,
            },
            include: { emails: { orderBy: { createdAt: "asc" } } },
          });
          const dto = serializeLead(unsubLead, { includeHtml: false });
          dto.contactName = meta?.contactName ?? null;
          dto.contactTitle = meta?.contactTitle ?? null;
          dto.linkedinUrl = meta?.linkedinUrl ?? null;
          dto.openCount = tSummary?.openCount ?? 0;
          dto.clickCount = tSummary?.clickCount ?? 0;
          newReplies++;
          updatedLeads.push(dto);
          emitRealtimeEvent({ type: "lead:updated", lead: dto });
          emitActivityLog({
            stage: 7,
            level: "warning",
            leadId: dto.id,
            message: `${dto.businessName} (${senderEmail}) opted out / not interested — marked UNSUBSCRIBED & sequence stopped.`,
          });
          continue;
        }

        const serializedHistory: EmailThreadDTO[] = matchedLead.emails.map((e) => ({
          id: e.id,
          leadId: e.leadId,
          direction: e.direction as EmailThreadDTO["direction"],
          messageType: e.messageType as EmailThreadDTO["messageType"],
          sender: e.sender,
          recipient: e.recipient,
          subject: e.subject,
          body: e.body,
          provider: e.provider,
          externalMessageId: e.externalMessageId,
          aiIntent: e.aiIntent,
          createdAt: e.createdAt.toISOString(),
        }));

        let intent: SalesIntent = "INTERESTED";
        let draftReplySubject = parsedMsg.subject?.toLowerCase().startsWith("re:")
          ? parsedMsg.subject
          : `Re: ${parsedMsg.subject || matchedLead.businessName}`;
        let draftReplyBody = `Hi ${meta?.contactName || `${matchedLead.businessName} team`},\n\nThanks so much for getting back to me! Here is the live preview link I put together for ${matchedLead.businessName}: ${matchedLead.demoUrl || ""}\n\nHappy to jump on a quick 10-minute call this week if you'd like any tweaks.${settings.calendarBookingLink ? ` You can grab a convenient time here: ${settings.calendarBookingLink}` : ""}`;
        let meetingNotes: string | null = null;

        try {
          const aiReply = await generateSalesAgentReply({
            lead: {
              businessName: matchedLead.businessName,
              category: matchedLead.category,
              city: matchedLead.city,
              address: matchedLead.address,
              phone: matchedLead.phone,
              rating: matchedLead.rating,
              reviewCount: matchedLead.reviewCount,
              reviewsSummary: safeJsonParse<ReviewSnippet[]>(matchedLead.reviewsSummary, []),
              existingWebsite: matchedLead.existingWebsite,
              extractedEmail: matchedLead.extractedEmail,
              contactName: meta?.contactName ?? null,
              businessDescription: matchedLead.businessDescription,
              scrapedPageTitle: matchedLead.scrapedPageTitle,
              scrapedMetaDescription: matchedLead.scrapedMetaDescription,
              websitePainPoints: safeJsonParse<WebsitePainPointAudit | null>(
                matchedLead.websitePainPoints,
                null
              ),
              websiteStatus: (matchedLead.websiteStatus === "NEEDS_REDESIGN"
                ? "NEEDS_REDESIGN"
                : "NO_WEBSITE") as WebsiteStatus,
              offerType: normalizeOfferTrack(matchedLead.offerType),
              targetCountry: resolveLeadCountry(matchedLead.targetCountry, matchedLead.city).code,
            },
            demoUrl: matchedLead.demoUrl || "",
            conversation: serializedHistory,
            latestClientReply: parsedMsg.body,
            latestSubject: parsedMsg.subject,
            settings,
          });
          intent = aiReply.intent;
          draftReplySubject = aiReply.replySubject;
          draftReplyBody = aiReply.replyBody;
          meetingNotes = aiReply.meetingNotes;
        } catch {
          // Use clean fallback draft if LLM quota reached
        }

        await prisma.emailThread.update({
          where: { id: inboundRecord.id },
          data: { aiIntent: intent },
        });

        const isNotInterested = intent === "NOT_INTERESTED";
        const isBooked = intent === "BOOKING_CONFIRMED";

        const updatedLead = await prisma.lead.update({
          where: { id: matchedLead.id },
          data: {
            replied: true,
            emailStatus: isNotInterested
              ? "UNSUBSCRIBED"
              : isBooked
                ? "MEETING_BOOKED"
                : "REPLIED",
            pipelineStage: isBooked ? 8 : Math.max(matchedLead.pipelineStage, 7),
            followUpDueAt: null, // Auto-stop all future sequence follow-ups!
            ...(isNotInterested
              ? {
                  unsubscribedAt: new Date(),
                  sequencePaused: true,
                  draftReplySubject: null,
                  draftReplyBody: null,
                }
              : {
                  draftReplySubject,
                  draftReplyBody,
                }),
            ...(isBooked
              ? {
                  meetingBookedAt: new Date(),
                  meetingNotes: meetingNotes || "Confirmed via inbound email reply",
                }
              : {}),
          },
          include: { emails: { orderBy: { createdAt: "asc" } } },
        });

        const dto = serializeLead(updatedLead, { includeHtml: false });
        dto.contactName = meta?.contactName ?? null;
        dto.contactTitle = meta?.contactTitle ?? null;
        dto.linkedinUrl = meta?.linkedinUrl ?? null;
        dto.openCount = tSummary?.openCount ?? 0;
        dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
        dto.clickCount = tSummary?.clickCount ?? 0;
        dto.lastClickedAt = tSummary?.lastClickedAt ?? null;

        newReplies++;
        updatedLeads.push(dto);

        emitRealtimeEvent({ type: "lead:updated", lead: dto });
        emitActivityLog({
          stage: 7,
          level: isNotInterested ? "warning" : "success",
          leadId: dto.id,
          message: isNotInterested
            ? `${dto.businessName} (${senderEmail}) replied not interested — marked UNSUBSCRIBED & sequence stopped.`
            : `New reply synced from ${dto.businessName} (${senderEmail}) via ${imapHost}! Auto follow-ups stopped & AI reply draft ready.`,
        });

        if (!isNotInterested) {
          await sendHotLeadAlertEmail({
            eventType: "CLIENT_REPLIED",
            lead: dto,
            detail: `From: ${senderEmail}\nSubject: ${parsedMsg.subject}\n\n${parsedMsg.body.slice(0, 600)}`,
            settings,
          }).catch(() => {});
          if (settings.sheetsWebhookUrl) {
            await syncLeadToSheetsWebhook({
              webhookUrl: settings.sheetsWebhookUrl,
              event: "CLIENT_REPLIED",
              lead: dto,
            });
          }
        }
      }

      client.close();
    } catch (err) {
      client?.close();
      const msg = err instanceof Error ? err.message : "IMAP sync error";
      warnings.push(`${acc.email}: ${msg}`);
    }
  }

  return { checkedAccounts, newReplies, bouncesDetected, updatedLeads, warnings };
}
