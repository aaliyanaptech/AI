import { prisma } from "./prisma";

export interface LeadContactMetaRecord {
  leadId: string;
  contactName: string;
  contactTitle: string;
  linkedinUrl: string;
}

export async function ensureLeadContactMetaTable(): Promise<void> {
  // Managed natively by Prisma schema on PostgreSQL
}

export async function saveLeadContactMeta(params: {
  leadId: string;
  contactName?: string | null;
  contactTitle?: string | null;
  linkedinUrl?: string | null;
  allowClear?: boolean;
}): Promise<void> {
  const cleanName = (params.contactName ?? "").trim();
  const cleanTitle = (params.contactTitle ?? "").trim();
  const cleanUrl = (params.linkedinUrl ?? "").trim();
  if (!params.leadId) return;
  if (!params.allowClear && !cleanName && !cleanTitle && !cleanUrl) return;

  const existing = await prisma.leadContactMeta
    .findUnique({ where: { leadId: params.leadId } })
    .catch(() => null);

  await prisma.leadContactMeta.upsert({
    where: { leadId: params.leadId },
    create: {
      leadId: params.leadId,
      contactName: cleanName,
      contactTitle: cleanTitle,
      linkedinUrl: cleanUrl,
    },
    update: {
      contactName: params.allowClear && params.contactName !== undefined ? cleanName : cleanName || existing?.contactName || "",
      contactTitle: params.allowClear && params.contactTitle !== undefined ? cleanTitle : cleanTitle || existing?.contactTitle || "",
      linkedinUrl: params.allowClear && params.linkedinUrl !== undefined ? cleanUrl : cleanUrl || existing?.linkedinUrl || "",
      updatedAt: new Date(),
    },
  });
}

export async function saveLeadContactName(leadId: string, contactName: string): Promise<void> {
  await saveLeadContactMeta({ leadId, contactName });
}

export async function getLeadContactMetaById(leadId: string): Promise<LeadContactMetaRecord | null> {
  if (!leadId) return null;
  const r = await prisma.leadContactMeta
    .findUnique({ where: { leadId } })
    .catch(() => null);
  if (!r) return null;
  return {
    leadId: r.leadId,
    contactName: (r.contactName ?? "").trim(),
    contactTitle: (r.contactTitle ?? "").trim(),
    linkedinUrl: (r.linkedinUrl ?? "").trim(),
  };
}

export async function deleteLeadContactMeta(leadId?: string | string[]): Promise<void> {
  if (!leadId) {
    await prisma.leadContactMeta.deleteMany({}).catch(() => {});
    return;
  }
  if (Array.isArray(leadId)) {
    if (leadId.length === 0) return;
    await prisma.leadContactMeta.deleteMany({ where: { leadId: { in: leadId } } }).catch(() => {});
    return;
  }
  await prisma.leadContactMeta.deleteMany({ where: { leadId } }).catch(() => {});
}

export async function getLeadContactMetaMap(): Promise<Map<string, LeadContactMetaRecord>> {
  const rows = await prisma.leadContactMeta.findMany().catch(() => []);
  const map = new Map<string, LeadContactMetaRecord>();
  for (const r of rows) {
    map.set(r.leadId, {
      leadId: r.leadId,
      contactName: (r.contactName ?? "").trim(),
      contactTitle: (r.contactTitle ?? "").trim(),
      linkedinUrl: (r.linkedinUrl ?? "").trim(),
    });
  }
  return map;
}

export async function getLeadContactName(leadId: string): Promise<string | null> {
  if (!leadId) return null;
  const row = await prisma.leadContactMeta
    .findUnique({ where: { leadId }, select: { contactName: true } })
    .catch(() => null);
  const val = row?.contactName?.trim();
  return val ? val : null;
}

const NON_NAME_WORDS = new Set([
  "dental", "dentist", "dentistry", "clinic", "care", "smile", "smiles", "family",
  "cosmetic", "implant", "implants", "ortho", "orthodontics", "pediatric", "emergency",
  "austin", "miami", "denver", "seattle", "chicago", "dallas", "houston", "texas",
  "florida", "brooklyn", "new", "york", "city", "downtown", "north", "south", "east", "west",
  "central", "lake", "hill", "hills", "park", "street", "avenue", "road", "drive", "suite",
  "center", "centre", "group", "associates", "partners", "studio", "spa", "medspa", "salon",
  "health", "medical", "wellness", "therapy", "chiropractic", "vision", "eye", "vet",
  "roofing", "hvac", "heating", "cooling", "plumbing", "electric", "auto", "detailing",
  "coffee", "cafe", "bakery", "law", "legal", "firm", "realty", "estate", "fitness", "gym",
  "team", "office", "info", "hello", "hi", "contact", "admin", "support", "sales", "billing",
  "frontdesk", "desk", "reception", "appointments", "appointment", "booking", "bookings",
  "schedule", "service", "services", "staff", "patient", "patients", "doctor", "doctors",
  "practice", "general", "help", "mail", "email", "inquiry", "inquiries", "marketing",
  "manager", "owner", "founder", "client", "clients", "welcome", "home", "about", "meet",
  "our", "your", "the", "and", "for", "with", "best", "top", "premier", "modern", "artistic",
  "advanced", "complete", "total", "bright", "pure", "clean", "pro", "express", "plus",
  "llc", "inc", "corp", "ltd", "dds", "dmd", "md", "pc", "pllc", "pa",
]);

// Common first names for safe single-token email local-part recognition (e.g., sarah@clinic.com)
const COMMON_FIRST_NAMES = new Set([
  "aaron", "abigail", "adam", "adrian", "aiden", "alan", "albert", "alex", "alexander",
  "alexis", "alice", "alicia", "allison", "alyssa", "amanda", "amber", "amy", "andrea",
  "andrew", "angela", "anna", "anthony", "ashley", "audrey", "austin", "ava", "barbara",
  "ben", "benjamin", "beth", "beverly", "brad", "bradley", "brandon", "brenda", "brent",
  "brett", "brian", "brittany", "brooke", "bruce", "bryan", "caleb", "cameron", "carl",
  "carlos", "carol", "caroline", "carolyn", "carter", "catherine", "chad", "charles",
  "charlie", "charlotte", "chase", "cheryl", "chloe", "chris", "christian", "christina",
  "christine", "christopher", "cindy", "claire", "claudia", "cody", "cole", "colin",
  "connor", "corey", "courtney", "craig", "crystal", "curtis", "cynthia", "dan", "dana",
  "daniel", "danielle", "dave", "david", "dawn", "dean", "debbie", "deborah", "debra",
  "denise", "dennis", "derek", "diana", "diane", "donald", "donna", "dorothy", "doug",
  "douglas", "drew", "dylan", "ed", "eddie", "edward", "elaine", "eleanor", "elena",
  "eli", "elijah", "elizabeth", "ella", "ellen", "emily", "emma", "eric", "erica",
  "erik", "erin", "ethan", "eva", "evan", "evelyn", "faith", "farah", "frank", "fred",
  "gabriel", "gary", "gavin", "george", "gerald", "gina", "gloria", "grace", "graham",
  "grant", "greg", "gregory", "hailey", "haley", "hannah", "harold", "harry", "heather",
  "helen", "henry", "holly", "howard", "hunter", "ian", "isaac", "isabella", "jack",
  "jackson", "jacob", "jacqueline", "jake", "james", "jamie", "jane", "janet", "janice",
  "jared", "jason", "jay", "jean", "jeff", "jeffrey", "jen", "jenna", "jennifer",
  "jenny", "jeremy", "jerry", "jesse", "jessica", "jill", "jim", "jimmy", "joan",
  "joanne", "joe", "joel", "john", "johnny", "jon", "jonathan", "jordan", "jorge",
  "jose", "joseph", "josh", "joshua", "joy", "joyce", "juan", "judith", "judy",
  "julia", "julian", "julie", "justin", "kaitlyn", "karen", "karl", "kate", "katelyn",
  "katherine", "kathleen", "kathryn", "kathy", "katie", "kayla", "keith", "kelly",
  "ken", "kendra", "kenneth", "kevin", "kim", "kimberly", "kristen", "kristin",
  "kristina", "kyle", "laura", "lauren", "lawrence", "leah", "lee", "leo", "leonard",
  "leslie", "liam", "lillian", "lily", "linda", "lindsay", "lindsey", "lisa", "logan",
  "lori", "louis", "lucas", "lucy", "luis", "luke", "lynn", "madison", "maggie",
  "marc", "marcus", "margaret", "maria", "marie", "marilyn", "marissa", "mark",
  "martha", "martin", "mary", "mason", "matt", "matthew", "megan", "melanie",
  "melissa", "michael", "michele", "michelle", "mike", "miranda", "mitchell", "molly",
  "monica", "morgan", "nancy", "natalie", "natasha", "nathan", "nathaniel", "neil",
  "nicholas", "nick", "nicole", "nina", "noah", "nora", "norma", "olivia", "omar",
  "owen", "paige", "pam", "pamela", "pat", "patricia", "patrick", "paul", "paula",
  "pedro", "peggy", "peter", "phil", "philip", "phillip", "rachel", "ralph", "randy",
  "ray", "raymond", "rebecca", "regina", "renee", "rhonda", "ricardo", "richard",
  "rick", "riley", "rita", "rob", "robert", "roberta", "robin", "roger", "ron",
  "ronald", "rosa", "rose", "roy", "ruby", "russell", "ruth", "ryan", "sabrina",
  "sally", "sam", "samantha", "samuel", "sandra", "sara", "sarah", "savannah",
  "scott", "sean", "sebastian", "sergio", "seth", "shane", "shannon", "sharon",
  "shawn", "sheila", "shelby", "sherry", "shirley", "sierra", "simon", "sofia",
  "sophia", "spencer", "stacey", "stacy", "stanley", "stephanie", "stephen", "steve",
  "steven", "stuart", "sue", "summer", "susan", "suzanne", "sydney", "sylvia",
  "tammy", "tanya", "tara", "taylor", "teresa", "terry", "theresa", "thomas",
  "tiffany", "tim", "timothy", "tina", "todd", "tom", "tommy", "toni", "tony",
  "tracy", "travis", "trevor", "troy", "tyler", "valerie", "vanessa", "veronica",
  "vicki", "victor", "victoria", "vincent", "virginia", "vivian", "walter", "wanda",
  "warren", "wayne", "wendy", "wesley", "whitney", "william", "willie", "wyatt",
  "zach", "zachary", "zoe",
]);

function capitalizeWord(w: string): string {
  if (!w) return "";
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}

function isValidHumanToken(token: string): boolean {
  const clean = token.trim().toLowerCase();
  if (clean.length < 2 || clean.length > 18) return false;
  if (!/^[a-z]+(?:['-][a-z]+)?$/.test(clean)) return false;
  if (NON_NAME_WORDS.has(clean)) return false;
  return true;
}

function isValidPersonNamePhrase(candidate: string): boolean {
  const cleaned = candidate
    .replace(/\b(?:DDS|DMD|MD|DO|FAGD|FACD|PC|PLLC|PhD|MBA|Esq\.?)\b/gi, "")
    .replace(/[.,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return false;

  const isDoctor = /^Dr\.?\s+/i.test(cleaned);
  const withoutTitle = cleaned.replace(/^Dr\.?\s+/i, "").trim();
  const words = withoutTitle.split(/\s+/).filter(Boolean);

  if (isDoctor) {
    if (words.length < 1 || words.length > 3) return false;
    return words.every((w) => isValidHumanToken(w));
  }

  if (words.length < 2 || words.length > 3) return false;
  if (!words.every((w) => isValidHumanToken(w))) return false;
  // Require first word to look like a real human first name when no "Dr." title
  return COMMON_FIRST_NAMES.has(words[0].toLowerCase());
}

function formatCleanPersonName(raw: string): string {
  const cleaned = raw
    .replace(/\b(?:DDS|DMD|MD|DO|FAGD|FACD|PC|PLLC|PhD|MBA|Esq\.?)\b/gi, "")
    .replace(/[,]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const isDoctor = /^Dr\.?\s+/i.test(cleaned);
  const withoutTitle = cleaned.replace(/^Dr\.?\s+/i, "").trim();
  const words = withoutTitle
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(capitalizeWord);
  if (words.length === 0) return "";
  return isDoctor ? `Dr. ${words.join(" ")}` : words.join(" ");
}

/**
 * Extract a real human contact name (Doctor, Founder, Owner) from raw HTML.
 */
export function extractPersonNameFromHtml(html: string): string | null {
  // 1. Check JSON-LD Person / founder / employee schemas
  const jsonLdMatches = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
  );
  for (const m of jsonLdMatches) {
    const rawJson = m[1]?.trim();
    if (!rawJson) continue;
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      const queue: unknown[] = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length > 0) {
        const node = queue.shift();
        if (!node || typeof node !== "object") continue;
        const obj = node as Record<string, unknown>;
        if (Array.isArray(obj["@graph"])) queue.push(...obj["@graph"]);
        for (const relKey of ["founder", "employee", "member", "author"]) {
          const rel = obj[relKey];
          if (rel) {
            if (Array.isArray(rel)) queue.push(...rel);
            else queue.push(rel);
          }
        }
        const typeVal = String(obj["@type"] ?? "").toLowerCase();
        if (
          (typeVal === "person" || typeVal === "physician" || typeVal === "dentist") &&
          typeof obj.name === "string"
        ) {
          if (isValidPersonNamePhrase(obj.name)) {
            return formatCleanPersonName(obj.name);
          }
        }
      }
    } catch {
      // Ignore malformed JSON-LD
    }
  }

  // 2. Strip scripts/styles and scan visible text for explicit Doctor / Founder / Owner names
  const visibleText = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .slice(0, 60_000);

  // Match "Meet Dr. First Last" / "Dr. First Last, DDS" / "Dr. Last"
  const drPatterns = [
    /\b(?:Meet|About)\s+(Dr\.?\s+[A-Z][a-z]{1,16}(?:\s+[A-Z][a-z]{1,16})?)\b/g,
    /\b(Dr\.?\s+[A-Z][a-z]{1,16}\s+[A-Z][a-z]{1,16})(?:,?\s*(?:DDS|DMD|MD|DO|FAGD|FACD))?\b/g,
    /\b(Dr\.?\s+[A-Z][a-z]{2,16}),?\s*(?:DDS|DMD|MD|DO)\b/g,
  ];
  for (const rx of drPatterns) {
    let match: RegExpExecArray | null;
    while ((match = rx.exec(visibleText)) !== null) {
      const candidate = match[1];
      if (candidate && isValidPersonNamePhrase(candidate)) {
        return formatCleanPersonName(candidate);
      }
    }
  }

  // Match "Founder: First Last" / "Owner: First Last" / "Meet First Last, Founder"
  const rolePatterns = [
    /\b(?:Founder|Owner|Co-Founder|Principal|Lead Dentist|Medical Director|Managing Partner)\s*[:,\-–]\s*([A-Z][a-z]{1,16}\s+[A-Z][a-z]{1,16})\b/g,
    /\b([A-Z][a-z]{1,16}\s+[A-Z][a-z]{1,16})\s*,\s*(?:DDS|DMD|MD|Founder|Owner|Principal)\b/g,
  ];
  for (const rx of rolePatterns) {
    let match: RegExpExecArray | null;
    while ((match = rx.exec(visibleText)) !== null) {
      const candidate = match[1];
      if (candidate && isValidPersonNamePhrase(candidate)) {
        return formatCleanPersonName(candidate);
      }
    }
  }

  return null;
}

/**
 * Extract a real person's name from plain text fields (businessName, description, pageTitle).
 */
export function extractPersonNameFromText(text: string | null | undefined): string | null {
  if (!text) return null;
  const cleaned = text.replace(/\s+/g, " ").trim();
  const drMatch = cleaned.match(
    /\b(Dr\.?\s+[A-Z][a-z]{1,16}(?:\s+[A-Z][a-z]{1,16})?)\b/
  );
  if (drMatch?.[1] && isValidPersonNamePhrase(drMatch[1])) {
    return formatCleanPersonName(drMatch[1]);
  }
  const credMatch = cleaned.match(
    /\b([A-Z][a-z]{1,16}\s+[A-Z][a-z]{1,16}),?\s+(?:DDS|DMD|MD|DO)\b/
  );
  if (credMatch?.[1] && isValidPersonNamePhrase(credMatch[1])) {
    return `Dr. ${formatCleanPersonName(credMatch[1])}`;
  }
  return null;
}

/**
 * Extract a real person's name from an email local-part ONLY when it clearly represents a human.
 * Generic role emails (info@, dentalcare@, office@, frontdesk@, austindental@) return null.
 */
export function extractPersonNameFromEmail(
  email: string | null | undefined,
  businessName?: string | null
): string | null {
  const raw = (email ?? "").trim().toLowerCase();
  if (!raw.includes("@")) return null;
  const [localPart, domainPart] = raw.split("@");
  if (!localPart || localPart.length < 2) return null;

  const domainBase = (domainPart ?? "").split(".")[0]?.replace(/[^a-z]/g, "") ?? "";
  const bizFlat = (businessName ?? "").toLowerCase().replace(/[^a-z]/g, "");
  const localFlat = localPart.replace(/[^a-z]/g, "");

  // Reject if local part is basically the domain or business name (e.g. austinartisticdental@gmail.com)
  if (localFlat === domainBase || (bizFlat.length >= 4 && localFlat.includes(bizFlat))) {
    return null;
  }

  // Case 1: dr.smith@, dr_smith@, drsmith@
  const drSep = localPart.match(/^dr[._-]([a-z]{2,16})(?:[._-]([a-z]{2,16}))?$/);
  if (drSep) {
    const parts = [drSep[1], drSep[2]].filter((v): v is string => Boolean(v));
    if (parts.every((p) => isValidHumanToken(p))) {
      return `Dr. ${parts.map(capitalizeWord).join(" ")}`;
    }
  }
  const drJoined = localPart.match(/^dr([a-z]{3,15})$/);
  if (drJoined && isValidHumanToken(drJoined[1]) && !NON_NAME_WORDS.has(drJoined[1])) {
    return `Dr. ${capitalizeWord(drJoined[1])}`;
  }

  // Case 2: firstname.lastname@ or firstname_lastname@
  const splitParts = localPart.split(/[._-]+/).filter(Boolean);
  if (splitParts.length === 2) {
    const [first, last] = splitParts;
    if (
      COMMON_FIRST_NAMES.has(first) &&
      isValidHumanToken(last) &&
      !NON_NAME_WORDS.has(last)
    ) {
      return capitalizeWord(first);
    }
  }

  // Case 3: Single-token first name (ONLY if in verified common first names list & not city/business word)
  if (
    splitParts.length === 1 &&
    COMMON_FIRST_NAMES.has(localPart) &&
    !NON_NAME_WORDS.has(localPart)
  ) {
    return capitalizeWord(localPart);
  }

  return null;
}

function buildCleanBusinessTeamFallback(businessName: string, category: string): string {
  const trimmed = businessName.trim();
  // If businessName looks like a raw URL/domain (e.g., dentistinaustintx.com), use category team instead
  if (!trimmed || /^https?:\/\//i.test(trimmed) || /\.[a-z]{2,}$/i.test(trimmed)) {
    const cleanCat = category.trim() || "your";
    return `Hi ${cleanCat} Team,`;
  }
  // Remove redundant trailing "Team"
  const cleanBiz = trimmed.replace(/\s+team$/i, "").trim();
  return `Hi ${cleanBiz} Team,`;
}

export interface ResolvedOutreachRecipient {
  contactName: string | null;
  greetingLine: string; // e.g. "Hi Dr. Sarah Jenkins," OR "Hi Austin Artistic Dental Team,"
  usedRealName: boolean;
}

/**
 * Priority 1: Real extracted human name (from website HTML, business text, or personal email)
 * Priority 2: Clean Business / Clinic Team greeting (never "[Last Name]" or brackets!)
 */
function isPlausibleExplicitName(raw: string): boolean {
  const cleaned = raw.trim().replace(/^Dr\.?\s+/i, "");
  if (cleaned.length < 2 || cleaned.length > 60) return false;
  if (/\d|@|http|www\./i.test(cleaned)) return false;
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length < 1 || words.length > 4) return false;
  const firstLower = words[0].toLowerCase().replace(/[^a-z]/g, "");
  if (firstLower && NON_NAME_WORDS.has(firstLower)) return false;
  return words.every((w) => /^[\p{L}][\p{L}'’.-]{0,24}$/u.test(w));
}

export function resolveOutreachRecipient(params: {
  storedContactName?: string | null;
  businessName: string;
  category: string;
  extractedEmail?: string | null;
  businessDescription?: string | null;
  scrapedPageTitle?: string | null;
  scrapedMetaDescription?: string | null;
}): ResolvedOutreachRecipient {
  const explicitStored = params.storedContactName?.trim() || "";
  const candidates: Array<string | null> = [
    explicitStored && (isValidPersonNamePhrase(explicitStored) || isPlausibleExplicitName(explicitStored))
      ? explicitStored.startsWith("Dr")
        ? formatCleanPersonName(explicitStored)
        : explicitStored.replace(/\s+/g, " ").trim()
      : null,
    extractPersonNameFromText(params.businessName),
    extractPersonNameFromText(params.scrapedPageTitle),
    extractPersonNameFromText(params.businessDescription),
    extractPersonNameFromText(params.scrapedMetaDescription),
    extractPersonNameFromEmail(params.extractedEmail, params.businessName),
  ];

  const foundName = candidates.find((c): c is string => Boolean(c && c.trim().length > 0)) ?? null;
  if (foundName) {
    return {
      contactName: foundName,
      greetingLine: `Hi ${foundName},`,
      usedRealName: true,
    };
  }

  return {
    contactName: null,
    greetingLine: buildCleanBusinessTeamFallback(params.businessName, params.category),
    usedRealName: false,
  };
}

// Match ONLY actual LLM template placeholders like [First Name], [Your Agency], {name}, <first_name>
// Never clobber intentional bracketed copy like [Video] or [2 min]
const PLACEHOLDER_BRACKET_RX =
  /\[(?:[^\]\n]{0,20}(?:name|business|clinic|company|practice|city|location|agency|sender|your|owner|doctor|client|recipient|insert|placeholder|title)[^\]\n]{0,20})\]|\{(?:first|last|name|business|company|city|agency|owner|sender)[^}\n]{0,25}\}|<(?:first|last|owner|doctor|client|clinic|business|your)[^>\n]{0,30}>/gi;

/**
 * Hard post-LLM safety sanitizer: guarantees NO email can EVER contain "[Last Name]",
 * "[First Name]", "[Name]", "{name}", or any broken placeholder greeting.
 */
export function sanitizeOutreachDraft(params: {
  subject: string;
  body: string;
  recipient: ResolvedOutreachRecipient;
  businessName: string;
  city: string;
  agencyName: string;
}): { subject: string; body: string } {
  const cleanNameOrBiz = params.recipient.contactName || `${params.businessName} Team`;
  const replaceBrackets = (text: string): string =>
    text
      .replace(/\bDr\.?\s*\[[^\]]{1,30}\]/gi, cleanNameOrBiz)
      .replace(/\[(?:first\s*name|last\s*name|full\s*name|name|owner(?:'s)?\s*name|doctor(?:'s)?\s*name|contact\s*name|recipient)\]/gi, cleanNameOrBiz)
      .replace(/\[(?:business\s*name|clinic\s*name|company\s*name|practice\s*name)\]/gi, params.businessName)
      .replace(/\[(?:city|location)\]/gi, params.city)
      .replace(/\[(?:your\s*name|sender\s*name|agency\s*name|my\s*name)\]/gi, params.agencyName)
      .replace(PLACEHOLDER_BRACKET_RX, (match) => {
        const lower = match.toLowerCase();
        if (lower.includes("city") || lower.includes("location")) return params.city;
        if (lower.includes("agency") || lower.includes("sender") || lower.includes("your")) {
          return params.agencyName;
        }
        if (lower.includes("business") || lower.includes("clinic") || lower.includes("company")) {
          return params.businessName;
        }
        return cleanNameOrBiz;
      });

  const subject = replaceBrackets(params.subject).replace(/\s+/g, " ").trim();

  const rawLines = params.body.replace(/\r\n/g, "\n").trim().split("\n");
  const firstLine = rawLines[0]?.trim() ?? "";

  // Enforce verified greetingLine WITHOUT erasing a paragraph if the LLM put greeting + sentence on one line!
  const inlineGreetingMatch = firstLine.match(/^((?:hi|hello|hey|dear)\b[^,!:\n]{0,60}[,!:]+)\s*(.*)$/i);
  if (inlineGreetingMatch) {
    const remainder = (inlineGreetingMatch[2] || "").trim();
    if (remainder.length > 0) {
      rawLines[0] = `${params.recipient.greetingLine}\n\n${remainder}`;
    } else {
      rawLines[0] = params.recipient.greetingLine;
    }
  } else if (/^(?:hi|hello|hey|dear)\b/i.test(firstLine) && firstLine.length <= 65) {
    rawLines[0] = params.recipient.greetingLine;
  } else {
    rawLines.unshift(params.recipient.greetingLine, "");
  }

  const body = replaceBrackets(rawLines.join("\n"))
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { subject, body };
}
