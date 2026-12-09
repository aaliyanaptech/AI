import tls from "node:tls";
import MailComposer from "nodemailer/lib/mail-composer";

export interface ImapSentCopyInput {
  provider: string;
  smtpHost?: string | null;
  smtpUser?: string | null;
  smtpPass?: string | null;
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  text: string;
  html?: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
}

export interface ImapSentSyncResult {
  appended: boolean;
  folder?: string;
  imapHost?: string;
  reason?: string;
}

/**
 * Resolves the companion IMAPS (port 993) server for SMTP providers that do NOT
 * automatically copy SMTP-sent messages into the mailbox's Sent folder
 * (e.g. Hostinger, Titan, Zoho, and custom cPanel/Dovecot mail servers).
 * Gmail SMTP already saves copies to Gmail Sent automatically, so Gmail is skipped.
 */
export function resolveImapHostForSentSync(
  provider: string,
  smtpHost?: string | null
): string | null {
  const p = provider.toLowerCase().trim();
  const host = (smtpHost ?? "").toLowerCase().trim();

  if (!host || p === "gmail" || p === "resend" || host.includes("gmail.com")) {
    return null;
  }
  return resolveImapHostForReplySync(provider, smtpHost);
}

/**
 * Resolves IMAPS (port 993) server for inbox reply syncing across all SMTP providers
 * (including Hostinger Titan, Gmail SMTP App Password, Outlook/Office365, Zoho, Yahoo, iCloud).
 */
export function resolveImapHostForReplySync(
  provider: string,
  smtpHost?: string | null
): string | null {
  const p = provider.toLowerCase().trim();
  const host = (smtpHost ?? "").toLowerCase().trim();

  if (p === "resend") return null;
  if (p === "gmail" || host.includes("gmail.com")) {
    return "imap.gmail.com";
  }
  // Check Titan BEFORE generic hostinger (Hostinger Titan plans use provider="hostinger", smtpHost="smtp.titan.email")
  if (host.includes("titan.email")) {
    return "imap.titan.email";
  }
  if (p === "hostinger" || host.includes("hostinger.com")) {
    return "imap.hostinger.com";
  }
  if (p === "outlook" || host.includes("office365.com") || host.includes("outlook.com")) {
    return "outlook.office365.com";
  }
  if (p === "zoho" || host.includes("zoho.")) {
    return host
      ? host.replace(/^smtppro\./, "imappro.").replace(/^smtp\./, "imap.")
      : "imap.zoho.com";
  }
  if (p === "yahoo" || host.includes("yahoo.com")) {
    return "imap.mail.yahoo.com";
  }
  if (p === "icloud" || host.includes("me.com") || host.includes("icloud.com")) {
    return "imap.mail.me.com";
  }
  if (!host) return null;
  if (host.startsWith("smtp.")) {
    return `imap.${host.slice("smtp.".length)}`;
  }
  if (host.startsWith("mail.")) {
    return host;
  }
  return null;
}

function escapeImapString(val: string): string {
  return val.replace(/[\r\n\0]+/g, "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function parseMailboxFromListLine(line: string): { flags: string; name: string } | null {
  // Example: * LIST (\HasNoChildren \Sent) "." Sent
  // Example: * LIST (\HasNoChildren \Sent) "/" "INBOX.Sent"
  const match = line.match(/^\*\s+LIST\s+\(([^)]*)\)\s+(?:"[^"]*"|NIL)\s+(.+)$/i);
  if (!match) return null;
  const flags = match[1] ?? "";
  let name = (match[2] ?? "").trim();
  if (name.startsWith('"') && name.endsWith('"')) {
    name = name.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return { flags, name };
}

function selectSentMailbox(listLines: string[]): string {
  const parsed = listLines
    .map(parseMailboxFromListLine)
    .filter((x): x is { flags: string; name: string } => Boolean(x && x.name));

  // 1. Prefer RFC 6154 \Sent special-use attribute (supported by Hostinger Dovecot, Titan, Zoho)
  const specialUse = parsed.find((m) => /\\Sent\b/i.test(m.flags));
  if (specialUse) return specialUse.name;

  // 2. Fallback to standard Sent folder names
  const exactNames = ["sent", "inbox.sent", "sent items", "sent mail", "sent messages"];
  for (const target of exactNames) {
    const found = parsed.find((m) => m.name.toLowerCase() === target);
    if (found) return found.name;
  }

  return "Sent";
}

function buildRawMimeBuffer(input: ImapSentCopyInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const composer = new MailComposer({
      from: input.from,
      to: input.to,
      replyTo: input.replyTo,
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
      date: new Date(),
      ...(input.messageId ? { messageId: input.messageId } : {}),
      ...(input.inReplyTo ? { inReplyTo: input.inReplyTo } : {}),
      ...(input.references && input.references.length > 0
        ? { references: input.references.join(" ") }
        : {}),
    });
    composer.compile().build((err, message) => {
      if (err) reject(err);
      else resolve(message);
    });
  });
}

class SimpleImapSession {
  private socket: tls.TLSSocket;
  private buffer = "";
  private lineQueue: string[] = [];
  private waiter: ((line: string) => void) | null = null;
  private closed = false;

  constructor(host: string, port = 993) {
    this.socket = tls.connect({
      host,
      port,
      servername: host,
      rejectUnauthorized: true,
    });

    this.socket.setEncoding("utf8");
    this.socket.on("data", (chunk: string) => {
      this.buffer += chunk;
      let idx = this.buffer.indexOf("\r\n");
      while (idx !== -1) {
        const line = this.buffer.slice(0, idx);
        this.buffer = this.buffer.slice(idx + 2);
        if (this.waiter) {
          const fn = this.waiter;
          this.waiter = null;
          fn(line);
        } else {
          this.lineQueue.push(line);
        }
        idx = this.buffer.indexOf("\r\n");
      }
    });

    this.socket.on("close", () => {
      this.closed = true;
    });
    this.socket.on("error", () => {
      this.closed = true;
    });
  }

  private nextLine(timeoutMs: number): Promise<string> {
    if (this.lineQueue.length > 0) {
      return Promise.resolve(this.lineQueue.shift()!);
    }
    if (this.closed) {
      return Promise.reject(new Error("IMAP connection closed"));
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.waiter) this.waiter = null;
        reject(new Error("IMAP response timeout"));
      }, timeoutMs);

      const onError = (err: Error) => {
        clearTimeout(timer);
        if (this.waiter) this.waiter = null;
        reject(err);
      };

      const onClose = () => {
        clearTimeout(timer);
        if (this.waiter) this.waiter = null;
        reject(new Error("IMAP connection closed unexpectedly"));
      };

      this.socket.once("error", onError);
      this.socket.once("close", onClose);

      this.waiter = (line: string) => {
        clearTimeout(timer);
        this.socket.off("error", onError);
        this.socket.off("close", onClose);
        resolve(line);
      };
    });
  }

  async waitForGreeting(timeoutMs = 5000): Promise<void> {
    const line = await this.nextLine(timeoutMs);
    if (!line.startsWith("* OK") && !line.startsWith("* PREAUTH")) {
      throw new Error(`Unexpected IMAP greeting: ${line}`);
    }
  }

  async command(tag: string, cmd: string, timeoutMs = 5000): Promise<string[]> {
    this.socket.write(`${tag} ${cmd}\r\n`);
    const lines: string[] = [];
    while (true) {
      const line = await this.nextLine(timeoutMs);
      lines.push(line);
      if (line.startsWith(`${tag} OK`)) {
        return lines;
      }
      if (line.startsWith(`${tag} NO`) || line.startsWith(`${tag} BAD`)) {
        throw new Error(`IMAP command failed (${tag}): ${line}`);
      }
    }
  }

  async appendMessage(
    tag: string,
    mailbox: string,
    rawMessage: Buffer,
    timeoutMs = 6000
  ): Promise<void> {
    const quotedMailbox = `"${escapeImapString(mailbox)}"`;
    this.socket.write(`${tag} APPEND ${quotedMailbox} (\\Seen) {${rawMessage.length}}\r\n`);

    // Wait for server literal continuation ("+ ...")
    while (true) {
      const line = await this.nextLine(timeoutMs);
      if (line.startsWith("+")) {
        break;
      }
      if (line.startsWith(`${tag} NO`) || line.startsWith(`${tag} BAD`)) {
        throw new Error(`IMAP APPEND rejected: ${line}`);
      }
    }

    // Stream raw RFC-822 message followed by CRLF
    this.socket.write(rawMessage);
    this.socket.write("\r\n");

    while (true) {
      const line = await this.nextLine(timeoutMs);
      if (line.startsWith(`${tag} OK`)) {
        return;
      }
      if (line.startsWith(`${tag} NO`) || line.startsWith(`${tag} BAD`)) {
        throw new Error(`IMAP APPEND failed: ${line}`);
      }
    }
  }

  close(): void {
    try {
      if (!this.closed) {
        this.socket.write("A999 LOGOUT\r\n");
      }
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

/**
 * Appends a copy of an SMTP-sent email into the mailbox's IMAP Sent folder
 * so it appears immediately inside Hostinger / Titan / Zoho Webmail Sent.
 * Always non-fatal: never throws or blocks delivery if IMAP is unreachable.
 */
export async function appendSentCopyToImap(
  input: ImapSentCopyInput
): Promise<ImapSentSyncResult> {
  const imapHost = resolveImapHostForSentSync(input.provider, input.smtpHost);
  const user = (input.smtpUser ?? "").trim();
  const pass = (input.smtpPass ?? "").trim();

  if (!imapHost || !user || !pass) {
    return { appended: false, reason: "IMAP Sent sync not required or incomplete credentials" };
  }

  let session: SimpleImapSession | null = null;
  try {
    const rawMime = await buildRawMimeBuffer(input);
    session = new SimpleImapSession(imapHost, 993);

    await session.waitForGreeting(5000);
    await session.command(
      "A001",
      `LOGIN "${escapeImapString(user)}" "${escapeImapString(pass)}"`,
      5000
    );

    const listLines = await session.command("A002", 'LIST "" "*"', 5000);
    const sentFolder = selectSentMailbox(listLines);

    await session.appendMessage("A003", sentFolder, rawMime, 6000);
    session.close();

    return { appended: true, folder: sentFolder, imapHost };
  } catch (err) {
    session?.close();
    return {
      appended: false,
      imapHost,
      reason: err instanceof Error ? err.message : "IMAP Sent sync failed",
    };
  }
}
