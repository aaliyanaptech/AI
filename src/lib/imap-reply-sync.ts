import tls from "node:tls";
import { generateSalesAgentReply } from "./ai-builder";
import { sendHotLeadAlertEmail } from "./alerts";
import { getLeadContactMetaMap } from "./contact-name";
import { getLeadTrackingSummary } from "./email-tracking";
import { resolveImapHostForSentSync } from "./imap-sent-sync";
import { serializeLead } from "./lead-serializer";
import { normalizeOfferTrack, resolveLeadCountry } from "./offer-country";
import { listEmailAccounts } from "./mail-accounts";
import { prisma } from "./prisma";
import { emitActivityLog, emitRealtimeEvent } from "./realtime";
import { getEffectiveSettings, type EffectiveSettings } from "./settings";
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
  return val.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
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

  async readCommandResponse(tag: string, timeoutMs = 8000): Promise<string> {
    const start = Date.now();
    const okMarker = Buffer.from(`\r\n${tag} OK`);
    const noMarker = Buffer.from(`\r\n${tag} NO`);
    const badMarker = Buffer.from(`\r\n${tag} BAD`);
    const okStart = Buffer.from(`${tag} OK`);
    const noStart = Buffer.from(`${tag} NO`);
    const badStart = Buffer.from(`${tag} BAD`);

    while (true) {
      const text = this.rawBuf.toString("latin1");
      const hasEnd =
        this.rawBuf.includes(okMarker) ||
        this.rawBuf.includes(noMarker) ||
        this.rawBuf.includes(badMarker) ||
        this.rawBuf.subarray(0, okStart.length).equals(okStart) ||
        this.rawBuf.subarray(0, noStart.length).equals(noStart) ||
        this.rawBuf.subarray(0, badStart.length).equals(badStart);

      if (hasEnd) {
        const lastCrLf = this.rawBuf.lastIndexOf("\r\n");
        if (lastCrLf >= 0) {
          const slice = this.rawBuf.subarray(0, lastCrLf + 2).toString("utf8");
          this.rawBuf = this.rawBuf.subarray(lastCrLf + 2);
          if (text.includes(`${tag} NO`) || text.includes(`${tag} BAD`)) {
            throw new Error(`IMAP command failed (${tag}): ${slice.slice(-220)}`);
          }
          return slice;
        }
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
    this.socket.write(`${tag} ${cmd}\r\n`);
    return this.readCommandResponse(tag, timeoutMs);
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
  const raw = angleMatch ? angleMatch[1] : headerVal.match(/([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/i)?.[1];
  return raw ? raw.trim().toLowerCase() : null;
}

function decodeMimeWord(str: string): string {
  return str.replace(/=\?([^?]+)\?([BQ])\?([^?]*)\?=/gi, (_m, _cs, enc, data) => {
    try {
      if (enc.toUpperCase() === "B") {
        return Buffer.from(data, "base64").toString("utf8");
      }
      const qp = data.replace(/_/g, " ").replace(/=([0-9A-F]{2})/gi, (_: string, hex: string) =>
        String.fromCharCode(parseInt(hex, 16))
      );
      return Buffer.from(qp, "latin1").toString("utf8");
    } catch {
      return data;
    }
  });
}

function decodeQuotedPrintable(input: string): string {
  return input
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-F]{2})/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function cleanInboundBody(rawText: string): string {
  let text = rawText;

  // Extract first text/plain section if raw MIME multipart slipped into BODY[TEXT]
  const plainMatch = text.match(
    /Content-Type:\s*text\/plain[^\r\n]*[\r\n]+(?:Content-Transfer-Encoding:\s*([^\r\n]+)[\r\n]+)?[\r\n]+([\s\S]*?)(?:\r?\n--[A-Za-z0-9_=-]{8,}|$)/i
  );
  if (plainMatch) {
    const enc = (plainMatch[1] ?? "").toLowerCase();
    let part = plainMatch[2] ?? "";
    if (enc.includes("base64")) {
      try {
        part = Buffer.from(part.replace(/\s+/g, ""), "base64").toString("utf8");
      } catch {
        // keep as-is
      }
    } else if (enc.includes("quoted-printable") || /=[0-9A-F]{2}/.test(part)) {
      part = decodeQuotedPrintable(part);
    }
    text = part;
  } else {
    if (/=[0-9A-F]{2}/.test(text)) {
      text = decodeQuotedPrintable(text);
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

function parseHeadersAndBodyFromFetch(fetchResponse: string): {
  from: string;
  subject: string;
  messageId: string;
  autoSubmitted: string;
  body: string;
} {
  // Split literal blocks using FETCH format
  const headerMatch = fetchResponse.match(
    /BODY\[HEADER\.FIELDS[^\]]*\]\s+\{\d+\}\r?\n([\s\S]*?)\r?\n\s*BODY\[TEXT\]/i
  );
  const rawHeaders = headerMatch ? headerMatch[1] : fetchResponse;

  // Unfold RFC 5322 folded headers
  const unfolded = rawHeaders.replace(/\r?\n[ \t]+/g, " ");
  const getHeader = (name: string): string => {
    const re = new RegExp(`^${name}:\\s*(.*)$`, "im");
    const m = unfolded.match(re);
    return m ? decodeMimeWord(m[1].trim()) : "";
  };

  let body = "";
  const textLiteralMatch = fetchResponse.match(/BODY\[TEXT\]\s+\{(\d+)\}\r?\n([\s\S]*)/i);
  if (textLiteralMatch) {
    const declaredLen = Number(textLiteralMatch[1]) || 0;
    const afterBrace = textLiteralMatch[2] ?? "";
    body = declaredLen > 0 ? afterBrace.slice(0, declaredLen) : afterBrace;
  }

  return {
    from: getHeader("From"),
    subject: getHeader("Subject"),
    messageId: getHeader("Message-ID"),
    autoSubmitted: getHeader("Auto-Submitted"),
    body: cleanInboundBody(body),
  };
}

function isAutomatedBounceOrOof(params: {
  senderEmail: string;
  subject: string;
  autoSubmitted: string;
  ownEmail: string;
}): boolean {
  const { senderEmail, subject, autoSubmitted, ownEmail } = params;
  const s = senderEmail.toLowerCase();
  if (s === ownEmail.toLowerCase()) return true;
  if (
    s.startsWith("mailer-daemon@") ||
    s.startsWith("postmaster@") ||
    s.startsWith("no-reply@") ||
    s.startsWith("noreply@") ||
    s.startsWith("bounce")
  ) {
    return true;
  }
  if (autoSubmitted && autoSubmitted.toLowerCase() !== "no") return true;
  if (
    /\b(out of office|automatic reply|auto-reply|delivery status notification|undeliverable|mail delivery failed)\b/i.test(
      subject
    )
  ) {
    return true;
  }
  return false;
}

export interface ImapReplySyncSummary {
  checkedAccounts: number;
  newReplies: number;
  updatedLeads: LeadDTO[];
  warnings: string[];
}

export async function syncAllImapReplies(
  settingsArg?: EffectiveSettings
): Promise<ImapReplySyncSummary> {
  const settings = settingsArg ?? (await getEffectiveSettings());
  const accounts = await listEmailAccounts();

  // Build candidate SMTP accounts that have IMAP credentials
  const imapAccounts = accounts
    .map((acc) => ({
      acc,
      imapHost:
        acc.authType === "smtp" && (acc.smtpUser || acc.email) && acc.smtpPass
          ? resolveImapHostForSentSync(acc.provider, acc.smtpHost)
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
    const fallbackHost = resolveImapHostForSentSync(inferredProvider, settings.smtpHost);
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
      updatedLeads: [],
      warnings: [
        "No SMTP/IMAP mailbox with login credentials found. Connect Hostinger or Custom SMTP in /mail to auto-sync replies.",
      ],
    };
  }

  // Load all emailed leads once to match inbound senders quickly
  const allEmailedLeads = await prisma.lead.findMany({
    where: {
      OR: [
        { emailStatus: { not: "NOT_SENT" } },
        { emails: { some: { direction: "OUTBOUND" } } },
      ],
    },
    include: { emails: { orderBy: { createdAt: "asc" } } },
  });

  const leadByEmail = new Map<string, (typeof allEmailedLeads)[number]>();
  for (const lead of allEmailedLeads) {
    if (lead.extractedEmail) {
      leadByEmail.set(lead.extractedEmail.trim().toLowerCase(), lead);
    }
    for (const em of lead.emails) {
      if (em.direction === "OUTBOUND" && em.recipient) {
        leadByEmail.set(em.recipient.trim().toLowerCase(), lead);
      }
    }
  }

  let checkedAccounts = 0;
  let newReplies = 0;
  const updatedLeads: LeadDTO[] = [];
  const warnings: string[] = [];

  if (leadByEmail.size === 0) {
    return {
      checkedAccounts: imapAccounts.length,
      newReplies: 0,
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

      // Scan latest 35 messages newest-first so we stay well inside Vercel timeout
      const recentIds = ids.slice(-35).reverse();
      let tagSeq = 10;

      for (const seqId of recentIds) {
        tagSeq++;
        const tag = `F${tagSeq}`;
        const fetchResp = await client.command(
          tag,
          `FETCH ${seqId} (BODY.PEEK[HEADER.FIELDS (FROM SUBJECT MESSAGE-ID IN-REPLY-TO AUTO-SUBMITTED DATE)] BODY.PEEK[TEXT])`,
          5000
        );

        const parsedMsg = parseHeadersAndBodyFromFetch(fetchResp);
        const senderEmail = extractEmailAddress(parsedMsg.from);
        if (!senderEmail) continue;

        if (
          isAutomatedBounceOrOof({
            senderEmail,
            subject: parsedMsg.subject,
            autoSubmitted: parsedMsg.autoSubmitted,
            ownEmail: acc.email,
          })
        ) {
          continue;
        }

        const matchedLead = leadByEmail.get(senderEmail);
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

        // Prepare AI Smart Reply Draft (without auto-sending so user can approve in 1 click)
        const [metaMap, tSummary] = await Promise.all([
          getLeadContactMetaMap().catch(() => new Map()),
          getLeadTrackingSummary(matchedLead.id).catch(() => null),
        ]);
        const meta = metaMap.get(matchedLead.id);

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

        const isBooked = intent === "BOOKING_CONFIRMED";
        const updatedLead = await prisma.lead.update({
          where: { id: matchedLead.id },
          data: {
            replied: true,
            emailStatus: isBooked ? "MEETING_BOOKED" : "REPLIED",
            pipelineStage: isBooked ? 8 : Math.max(matchedLead.pipelineStage, 7),
            followUpDueAt: null, // Auto-stop all future sequence follow-ups!
            draftReplySubject,
            draftReplyBody,
            ...(isBooked
              ? {
                  meetingBookedAt: new Date(),
                  meetingNotes: meetingNotes || "Confirmed via inbound email reply",
                }
              : {}),
          },
          include: { emails: { orderBy: { createdAt: "asc" } } },
        });

        const dto = serializeLead(updatedLead);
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
          level: "success",
          leadId: dto.id,
          message: `New reply synced from ${dto.businessName} (${senderEmail}) via ${imapHost}! Auto follow-ups stopped & AI reply draft ready.`,
        });

        await sendHotLeadAlertEmail({
          eventType: "CLIENT_REPLIED",
          lead: dto,
          detail: `From: ${senderEmail}\nSubject: ${parsedMsg.subject}\n\n${parsedMsg.body.slice(0, 600)}`,
          settings,
        }).catch(() => {});
      }

      client.close();
    } catch (err) {
      client?.close();
      const msg = err instanceof Error ? err.message : "IMAP sync error";
      warnings.push(`${acc.email}: ${msg}`);
    }
  }

  return { checkedAccounts, newReplies, updatedLeads, warnings };
}
