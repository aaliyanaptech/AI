import dns from "node:dns/promises";
import { listEmailAccounts, type EmailAccountRecord } from "./mail-accounts";
import { prisma } from "./prisma";

const DISPOSABLE_OR_INVALID_DOMAINS = new Set([
  "example.com",
  "example.org",
  "example.net",
  "test.com",
  "localhost",
  "invalid",
  "mailinator.com",
  "guerrillamail.com",
  "10minutemail.com",
  "tempmail.com",
  "yopmail.com",
  "trashmail.com",
  "sharklasers.com",
  "dispostable.com",
  "fakeinbox.com",
  "throwawaymail.com",
  "wixpress.com",
  "sentry.io",
]);

export function getTodayUtcKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface MxCheckResult {
  valid: boolean;
  reason?: string;
  mxHost?: string;
}

/**
 * Free live DNS MX / A deliverability pre-check before sending cold outreach.
 * Prevents hard bounces from dead/typo domains to protect sender reputation.
 */
export async function verifyEmailMxDeliverability(email: string): Promise<MxCheckResult> {
  const clean = email.trim().toLowerCase();
  const match = clean.match(/^[^\s@]+@([a-z0-9.-]+\.[a-z]{2,})$/i);
  if (!match) {
    return { valid: false, reason: `Invalid email syntax: "${email}"` };
  }

  const domain = match[1].toLowerCase();
  if (DISPOSABLE_OR_INVALID_DOMAINS.has(domain)) {
    return { valid: false, reason: `Blocked disposable/placeholder domain "${domain}"` };
  }

  const timeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
    Promise.race([
      promise,
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("DNS_TIMEOUT")), ms)
      ),
    ]);

  try {
    const records = await timeout(dns.resolveMx(domain), 3000);
    if (Array.isArray(records) && records.length > 0) {
      const sorted = [...records].sort((a, b) => a.priority - b.priority);
      const best = sorted[0]?.exchange?.trim();
      // RFC 7505 null MX record (exchange === "" or ".") means domain explicitly accepts NO email
      if (!best || best === ".") {
        return {
          valid: false,
          reason: `Domain "${domain}" has a null MX record (does not accept email)`,
        };
      }
      return { valid: true, mxHost: best };
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code || (err instanceof Error ? err.message : "");
    if (code === "DNS_TIMEOUT" || code === "ETIMEOUT" || code === "ESERVFAIL" || code === "EREFUSED") {
      // Transient DNS issue — fail open so valid prospects are not wrongly blocked
      return { valid: true };
    }
    // RFC 5321: If no MX record exists (ENODATA), fallback to A record before rejecting
    if (code === "ENODATA" || code === "ENOTFOUND") {
      try {
        const aRecords = await timeout(dns.resolve4(domain), 2500);
        if (Array.isArray(aRecords) && aRecords.length > 0) {
          return { valid: true, mxHost: domain };
        }
      } catch {
        return {
          valid: false,
          reason: `Domain "${domain}" has no live MX/A mail server (would hard-bounce)`,
        };
      }
    }
  }

  return {
    valid: false,
    reason: `Domain "${domain}" has no reachable mail exchanger (would hard-bounce)`,
  };
}

export interface MailboxSelectionResult {
  account: EmailAccountRecord | null;
  allLimitReached: boolean;
  limitMessage?: string;
}

/**
 * Selects the optimal sending mailbox respecting daily warm-up caps and
 * optional multi-mailbox round-robin rotation.
 */
export async function selectMailboxForSend(options: {
  enableRotation: boolean;
  preferredAccountId?: string;
  ignoreDailyLimit?: boolean;
}): Promise<MailboxSelectionResult> {
  const accounts = await listEmailAccounts();
  if (accounts.length === 0) {
    return { account: null, allLimitReached: false };
  }

  const today = getTodayUtcKey();
  const withTodayCount = accounts.map((acc) => ({
    ...acc,
    sentToday: acc.sentTodayDate === today ? acc.sentToday : 0,
    dailyLimit: Math.max(1, acc.dailyLimit || 40),
  }));

  if (options.preferredAccountId) {
    const chosen = withTodayCount.find((a) => a.id === options.preferredAccountId) ?? null;
    if (chosen) {
      if (!options.ignoreDailyLimit && chosen.sentToday >= chosen.dailyLimit) {
        return {
          account: null,
          allLimitReached: true,
          limitMessage: `Mailbox "${chosen.email}" reached its daily safe limit (${chosen.sentToday}/${chosen.dailyLimit} sent today). Increase Daily Limit in /mail or enable Multi-Mailbox Rotation in /settings.`,
        };
      }
      return { account: chosen, allLimitReached: false };
    }
  }

  // Rotation mode: pick the lowest-sent-today eligible mailbox under daily cap
  if (options.enableRotation && withTodayCount.length > 1) {
    const pool = withTodayCount.filter((a) => a.rotationEnabled !== false);
    const candidates = pool.length > 0 ? pool : withTodayCount;
    const underCap = options.ignoreDailyLimit
      ? candidates
      : candidates.filter((a) => a.sentToday < a.dailyLimit);

    if (underCap.length === 0) {
      const totalSent = candidates.reduce((s, a) => s + a.sentToday, 0);
      const totalCap = candidates.reduce((s, a) => s + a.dailyLimit, 0);
      return {
        account: null,
        allLimitReached: true,
        limitMessage: `All ${candidates.length} mailboxes reached today's safe sending cap (${totalSent}/${totalCap} sent today). Resets automatically tomorrow, or raise Daily Limit in /mail.`,
      };
    }

    // Prefer verified mailboxes, then lowest sentToday (true round-robin balance)
    underCap.sort((a, b) => {
      if (a.sentToday !== b.sentToday) return a.sentToday - b.sentToday;
      if (a.isVerified !== b.isVerified) return a.isVerified ? -1 : 1;
      return a.isDefault ? -1 : 1;
    });

    return { account: underCap[0], allLimitReached: false };
  }

  // Single-mailbox mode: use active default mailbox
  const defaultAcc =
    withTodayCount.find((a) => a.isDefault) ??
    withTodayCount.find((a) => a.isVerified) ??
    withTodayCount[0];

  if (!options.ignoreDailyLimit && defaultAcc.sentToday >= defaultAcc.dailyLimit) {
    return {
      account: null,
      allLimitReached: true,
      limitMessage: `Active mailbox "${defaultAcc.email}" reached today's safe sending cap (${defaultAcc.sentToday}/${defaultAcc.dailyLimit} sent today). Raise Daily Limit in /mail or add another mailbox with Rotation ON in /settings.`,
    };
  }

  return { account: defaultAcc, allLimitReached: false };
}

export async function recordMailboxSend(accountId: string): Promise<void> {
  const today = getTodayUtcKey();
  const existing = await prisma.emailAccount.findUnique({
    where: { id: accountId },
    select: { sentToday: true, sentTodayDate: true },
  });
  if (!existing) return;

  const nextCount = existing.sentTodayDate === today ? existing.sentToday + 1 : 1;
  await prisma.emailAccount.update({
    where: { id: accountId },
    data: {
      sentToday: nextCount,
      sentTodayDate: today,
    },
  });
}
