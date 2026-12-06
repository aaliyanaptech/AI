import { prisma } from "./prisma";

export interface DuplicateCheckResult {
  isDuplicate: boolean;
  reason?: string;
}

export async function ensureContactedEmailLogTable(): Promise<void> {
  // Managed natively by Prisma schema on PostgreSQL
}

export function normalizeEmailKey(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function normalizeWebsiteDomain(url: string | null | undefined): string {
  const raw = (url ?? "").trim().toLowerCase();
  if (!raw) return "";
  try {
    const parsed = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
    return parsed.hostname.replace(/^www\./, "").trim();
  } catch {
    return raw
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .split("?")[0]
      .trim();
  }
}

export function normalizeBusinessCityKey(
  businessName: string | null | undefined,
  city: string | null | undefined
): string {
  const cleanName = (businessName ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  const cleanCity = (city ?? "")
    .split(",")[0]
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (!cleanName) return "";
  return `${cleanName}|${cleanCity}`;
}

export function normalizePhoneKey(phone: string | null | undefined): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 7) return "";
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export async function recordContactedEmail(params: {
  email: string;
  businessName?: string | null;
  city?: string | null;
  website?: string | null;
}): Promise<void> {
  const emailKey = normalizeEmailKey(params.email);
  if (!emailKey) return;
  const businessKey = normalizeBusinessCityKey(params.businessName, params.city);
  const websiteDomain = normalizeWebsiteDomain(params.website);

  const existing = await prisma.contactedEmailLog
    .findUnique({ where: { email: emailKey } })
    .catch(() => null);

  await prisma.contactedEmailLog.upsert({
    where: { email: emailKey },
    create: {
      email: emailKey,
      businessKey,
      websiteDomain,
      sentAt: new Date(),
    },
    update: {
      businessKey: businessKey || existing?.businessKey || "",
      websiteDomain: websiteDomain || existing?.websiteDomain || "",
      sentAt: new Date(),
    },
  });
}

export async function hasEmailAlreadyBeenSent(email: string): Promise<boolean> {
  const emailKey = normalizeEmailKey(email);
  if (!emailKey) return false;

  const [logged, existingThread, existingEmailedLead] = await Promise.all([
    prisma.contactedEmailLog
      .findFirst({
        where: { email: { equals: emailKey, mode: "insensitive" } },
        select: { email: true },
      })
      .catch(() => null),
    prisma.emailThread
      .findFirst({
        where: {
          direction: "OUTBOUND",
          recipient: { equals: emailKey, mode: "insensitive" },
        },
        select: { id: true },
      })
      .catch(() => null),
    prisma.lead
      .findFirst({
        where: {
          emailStatus: { not: "NOT_SENT" },
          extractedEmail: { equals: emailKey, mode: "insensitive" },
        },
        select: { id: true },
      })
      .catch(() => null),
  ]);

  return Boolean(logged || existingThread || existingEmailedLead);
}

export class LeadDuplicateAnalyzer {
  private readonly existingEmails = new Set<string>();
  private readonly emailedEmails = new Set<string>();
  private readonly existingDomains = new Set<string>();
  private readonly existingBusinessKeys = new Set<string>();
  private readonly existingPhones = new Set<string>();
  public skippedCount = 0;

  static async loadFromDatabase(): Promise<LeadDuplicateAnalyzer> {
    await ensureContactedEmailLogTable();
    const analyzer = new LeadDuplicateAnalyzer();

    const [leads, outboundThreads, contactedLogs] = await Promise.all([
      prisma.lead.findMany({
        select: {
          businessName: true,
          city: true,
          existingWebsite: true,
          extractedEmail: true,
          phone: true,
          emailStatus: true,
        },
      }),
      prisma.emailThread.findMany({
        where: { direction: "OUTBOUND" },
        select: { recipient: true },
      }),
      prisma.contactedEmailLog
        .findMany({
          select: { email: true, businessKey: true, websiteDomain: true },
        })
        .catch(() => []),
    ]);

    for (const lead of leads) {
      const emailKey = normalizeEmailKey(lead.extractedEmail);
      if (emailKey) {
        analyzer.existingEmails.add(emailKey);
        if (lead.emailStatus !== "NOT_SENT") {
          analyzer.emailedEmails.add(emailKey);
        }
      }
      const domain = normalizeWebsiteDomain(lead.existingWebsite);
      if (domain) analyzer.existingDomains.add(domain);

      const bizKey = normalizeBusinessCityKey(lead.businessName, lead.city);
      if (bizKey) analyzer.existingBusinessKeys.add(bizKey);

      const phoneKey = normalizePhoneKey(lead.phone);
      if (phoneKey) analyzer.existingPhones.add(phoneKey);
    }

    for (const thread of outboundThreads) {
      const emailKey = normalizeEmailKey(thread.recipient);
      if (emailKey) {
        analyzer.existingEmails.add(emailKey);
        analyzer.emailedEmails.add(emailKey);
      }
    }

    for (const log of contactedLogs) {
      const emailKey = normalizeEmailKey(log.email);
      if (emailKey) {
        analyzer.existingEmails.add(emailKey);
        analyzer.emailedEmails.add(emailKey);
      }
      if (log.businessKey) analyzer.existingBusinessKeys.add(log.businessKey);
      if (log.websiteDomain) analyzer.existingDomains.add(log.websiteDomain);
    }

    return analyzer;
  }

  check(candidate: {
    businessName?: string | null;
    city?: string | null;
    existingWebsite?: string | null;
    extractedEmail?: string | null;
    phone?: string | null;
  }): DuplicateCheckResult {
    const emailKey = normalizeEmailKey(candidate.extractedEmail);
    if (emailKey) {
      if (this.emailedEmails.has(emailKey)) {
        return { isDuplicate: true, reason: `email already contacted (${emailKey})` };
      }
      if (this.existingEmails.has(emailKey)) {
        return { isDuplicate: true, reason: `email already in pipeline (${emailKey})` };
      }
    }

    const domain = normalizeWebsiteDomain(candidate.existingWebsite);
    if (domain && this.existingDomains.has(domain)) {
      return { isDuplicate: true, reason: `website already in pipeline (${domain})` };
    }

    const bizKey = normalizeBusinessCityKey(candidate.businessName, candidate.city);
    if (bizKey && this.existingBusinessKeys.has(bizKey)) {
      return { isDuplicate: true, reason: "business already exists in pipeline" };
    }

    const phoneKey = normalizePhoneKey(candidate.phone);
    if (phoneKey && this.existingPhones.has(phoneKey)) {
      return { isDuplicate: true, reason: "phone number already exists in pipeline" };
    }

    return { isDuplicate: false };
  }

  remember(candidate: {
    businessName?: string | null;
    city?: string | null;
    existingWebsite?: string | null;
    extractedEmail?: string | null;
    phone?: string | null;
  }): void {
    const emailKey = normalizeEmailKey(candidate.extractedEmail);
    if (emailKey) this.existingEmails.add(emailKey);

    const domain = normalizeWebsiteDomain(candidate.existingWebsite);
    if (domain) this.existingDomains.add(domain);

    const bizKey = normalizeBusinessCityKey(candidate.businessName, candidate.city);
    if (bizKey) this.existingBusinessKeys.add(bizKey);

    const phoneKey = normalizePhoneKey(candidate.phone);
    if (phoneKey) this.existingPhones.add(phoneKey);
  }
}
