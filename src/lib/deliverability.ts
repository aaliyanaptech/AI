import dns from "node:dns/promises";
import { listEmailAccounts, type EmailAccountRecord } from "./mail-accounts";
import { classifyEmailInboxType } from "./offer-country";
import { prisma } from "./prisma";

export { classifyEmailInboxType };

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
    // Empty MX array: fall back to A record per RFC 5321
    try {
      const aRecords = await timeout(dns.resolve4(domain), 2500);
      if (Array.isArray(aRecords) && aRecords.length > 0) {
        return { valid: true, mxHost: domain };
      }
    } catch (aErr) {
      const aCode = (aErr as NodeJS.ErrnoException)?.code || (aErr instanceof Error ? aErr.message : "");
      if (aCode === "DNS_TIMEOUT" || aCode === "ETIMEOUT" || aCode === "ESERVFAIL" || aCode === "EREFUSED") {
        return { valid: true };
      }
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
      } catch (aErr) {
        const aCode = (aErr as NodeJS.ErrnoException)?.code || (aErr instanceof Error ? aErr.message : "");
        if (aCode === "DNS_TIMEOUT" || aCode === "ETIMEOUT" || aCode === "ESERVFAIL" || aCode === "EREFUSED") {
          return { valid: true };
        }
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
  // Atomic increment when sentTodayDate is already today; atomic reset to 1 on a new UTC day
  const updatedToday = await prisma.emailAccount.updateMany({
    where: { id: accountId, sentTodayDate: today },
    data: { sentToday: { increment: 1 } },
  });
  if (updatedToday.count === 0) {
    await prisma.emailAccount.updateMany({
      where: { id: accountId },
      data: { sentToday: 1, sentTodayDate: today },
    });
  }
}

export interface DnsCheckItem {
  key: "mx" | "spf" | "dmarc" | "dkim";
  label: string;
  status: "pass" | "warn" | "fail";
  record: string | null;
  detail: string;
  fixHost?: string;
  fixType?: "TXT";
  fixValue?: string;
}

export interface DomainDeliverabilityReport {
  domain: string;
  score: number;
  summary: string;
  checks: DnsCheckItem[];
  checkedAt: string;
}

/**
 * Live DNS SPF / DKIM / DMARC / MX Deliverability Auditor for any connected sending domain
 * (e.g. smartsoftlabs.org on Hostinger) — pinpoints exact missing records causing Gmail/Outlook spam placement!
 */
export async function checkDomainDeliverability(
  emailOrDomain: string
): Promise<DomainDeliverabilityReport> {
  const raw = emailOrDomain.trim().toLowerCase();
  const domain = raw.includes("@") ? raw.split("@")[1] : raw.replace(/^https?:\/\//, "").split("/")[0];

  const withTimeout = <T>(p: Promise<T>, ms = 3500): Promise<T> =>
    Promise.race([
      p,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("DNS_TIMEOUT")), ms)),
    ]);

  const checks: DnsCheckItem[] = [];
  let score = 0;

  // 1. MX Records
  let detectedProvider: "hostinger" | "google" | "microsoft" | "zoho" | "other" = "other";
  try {
    const mx = await withTimeout(dns.resolveMx(domain));
    const best = [...mx]
      .sort((a, b) => a.priority - b.priority)
      .map((r) => (r.exchange ?? "").trim())
      .filter((ex) => ex.length > 0 && ex !== ".");
    if (best.length > 0) {
      const mxJoined = best.join(" ").toLowerCase();
      if (/hostinger|titan\.email/.test(mxJoined)) detectedProvider = "hostinger";
      else if (/google|googlemail|aspmx/.test(mxJoined)) detectedProvider = "google";
      else if (/outlook|protection\.outlook/.test(mxJoined)) detectedProvider = "microsoft";
      else if (/zoho/.test(mxJoined)) detectedProvider = "zoho";

      score += 20;
      checks.push({
        key: "mx",
        label: "MX Mail Server",
        status: "pass",
        record: best.slice(0, 2).join(", "),
        detail: "Domain has valid incoming mail servers to receive prospect replies.",
      });
    } else {
      checks.push({
        key: "mx",
        label: "MX Mail Server",
        status: "fail",
        record: null,
        detail: "No valid MX records found (empty or null MX) — replies cannot be delivered.",
      });
    }
  } catch {
    checks.push({
      key: "mx",
      label: "MX Mail Server",
      status: "fail",
      record: null,
      detail: "Could not resolve MX records for this domain.",
    });
  }

  const suggestedSpf =
    detectedProvider === "google"
      ? "v=spf1 include:_spf.google.com ~all"
      : detectedProvider === "microsoft"
        ? "v=spf1 include:spf.protection.outlook.com ~all"
        : detectedProvider === "zoho"
          ? "v=spf1 include:zoho.com ~all"
          : "v=spf1 include:_spf.mail.hostinger.com ~all";

  // 2. SPF Record (TXT on root domain)
  let isHostinger = detectedProvider === "hostinger";
  try {
    const txtRows = await withTimeout(dns.resolveTxt(domain));
    const flat = txtRows.map((parts) => parts.join(""));
    const spf = flat.find((r) => r.toLowerCase().startsWith("v=spf1")) ?? null;
    if (spf) {
      if (/mail\.hostinger\.com|titan\.email/i.test(spf)) isHostinger = true;
      const multipleSpf = flat.filter((r) => r.toLowerCase().startsWith("v=spf1")).length > 1;
      const hasInsecurePlusAll = /\+all\b/i.test(spf);
      if (hasInsecurePlusAll) {
        score += 5;
        checks.push({
          key: "spf",
          label: "SPF Record",
          status: "fail",
          record: spf,
          detail: "SPF ends with '+all' (allows ANY server on earth to spoof your domain — Gmail/Outlook reject this). Change '+all' to '~all'.",
          fixHost: "@",
          fixType: "TXT",
          fixValue: spf.replace(/\+all\b/i, "~all"),
        });
      } else if (multipleSpf) {
        score += 10;
        checks.push({
          key: "spf",
          label: "SPF Record",
          status: "warn",
          record: spf,
          detail: "Multiple v=spf1 TXT records found! Merge them into ONE single SPF record or Gmail rejects authentication.",
        });
      } else {
        score += 30;
        checks.push({
          key: "spf",
          label: "SPF Record",
          status: "pass",
          record: spf,
          detail: "Valid SPF record authorizes your mail server to send on behalf of this domain.",
        });
      }
    } else {
      checks.push({
        key: "spf",
        label: "SPF Record",
        status: "fail",
        record: null,
        detail: "Missing SPF record — Gmail & Outlook heavily flag emails without SPF.",
        fixHost: "@",
        fixType: "TXT",
        fixValue: suggestedSpf,
      });
    }
  } catch {
    checks.push({
      key: "spf",
      label: "SPF Record",
      status: "fail",
      record: null,
      detail: "No TXT/SPF record resolved on root domain.",
      fixHost: "@",
      fixType: "TXT",
      fixValue: suggestedSpf,
    });
  }

  // 3. DMARC Record (_dmarc.<domain>)
  try {
    const dmarcRows = await withTimeout(dns.resolveTxt(`_dmarc.${domain}`));
    const flat = dmarcRows.map((parts) => parts.join(""));
    const dmarc = flat.find((r) => r.toLowerCase().startsWith("v=dmarc1")) ?? null;
    if (dmarc) {
      score += 25;
      checks.push({
        key: "dmarc",
        label: "DMARC Policy",
        status: "pass",
        record: dmarc,
        detail: "Valid DMARC policy detected (mandatory for Gmail & Yahoo Primary Inbox since 2024).",
      });
    } else {
      checks.push({
        key: "dmarc",
        label: "DMARC Policy",
        status: "fail",
        record: null,
        detail: "Missing _dmarc record — Gmail & Outlook often route unauthenticated cold mail straight to Spam.",
        fixHost: "_dmarc",
        fixType: "TXT",
        fixValue: `v=DMARC1; p=none; rua=mailto:dmarc@${domain}; adkim=r; aspf=r`,
      });
    }
  } catch {
    checks.push({
      key: "dmarc",
      label: "DMARC Policy",
      status: "fail",
      record: null,
      detail: "Missing _dmarc TXT record — add this in Hostinger DNS immediately for Primary Inbox delivery!",
      fixHost: "_dmarc",
      fixType: "TXT",
      fixValue: `v=DMARC1; p=none; rua=mailto:dmarc@${domain}; adkim=r; aspf=r`,
    });
  }

  // 4. DKIM Record (probe common Hostinger, Google, Microsoft, Titan, Zoho, Resend selectors)
  const selectors = [
    "hostingermail-a",
    "hostingermail-b",
    "hostingermail-c",
    "default",
    "google",
    "selector1",
    "selector2",
    "dkim",
    "zmail",
    "resend",
    "mail",
  ];
  let foundDkimSelector: string | null = null;
  let foundDkimRecord: string | null = null;

  const dkimLookups = await Promise.all(
    selectors.map(async (sel) => {
      const host = `${sel}._domainkey.${domain}`;
      try {
        const rows = await withTimeout(dns.resolveTxt(host), 2200);
        const joined = rows.map((r) => r.join("")).find((t) => /v=dkim1|p=/i.test(t));
        if (joined) return { sel, record: joined };
      } catch {
        // Also check CNAME (Hostinger often configures DKIM via CNAME!)
        try {
          const cnames = await withTimeout(dns.resolveCname(host), 2200);
          if (cnames.length > 0) return { sel, record: `CNAME -> ${cnames[0]}` };
        } catch {
          return null;
        }
      }
      return null;
    })
  );

  const firstDkim = dkimLookups.find((x) => x !== null);
  if (firstDkim) {
    foundDkimSelector = firstDkim.sel;
    foundDkimRecord = firstDkim.record;
  }

  if (foundDkimSelector && foundDkimRecord) {
    score += 25;
    checks.push({
      key: "dkim",
      label: "DKIM Signing",
      status: "pass",
      record: `${foundDkimSelector}._domainkey (${foundDkimRecord.slice(0, 72)}${foundDkimRecord.length > 72 ? "..." : ""})`,
      detail: "Cryptographic DKIM signature is active on your domain.",
    });
  } else {
    checks.push({
      key: "dkim",
      label: "DKIM Signing",
      status: "warn",
      record: null,
      detail: isHostinger
        ? "Could not find Hostinger DKIM keys (hostingermail-a/b/c). Open Hostinger hPanel -> Emails -> DNS Settings and click 'Add DKIM records'."
        : "No standard DKIM selector found (or custom selector used). Enable DKIM in your email provider's DNS settings.",
    });
  }

  const summary =
    score >= 95
      ? "Excellent! All Primary-Inbox DNS records (MX, SPF, DMARC, DKIM) are configured."
      : score >= 70
        ? "Good foundation, but fixing the warning/missing record below will noticeably lift Gmail/Outlook inbox placement."
        : "Action required: missing SPF/DMARC/DKIM records commonly send cold emails straight to Spam. Add the copy-paste DNS records below in Hostinger hPanel.";

  return {
    domain,
    score,
    summary,
    checks,
    checkedAt: new Date().toISOString(),
  };
}
