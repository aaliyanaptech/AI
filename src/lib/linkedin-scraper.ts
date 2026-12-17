import { ConfigurationError } from "./ai-builder";
import { cleanScrapedBusinessName, isRoleOrTitleOnlyName } from "./lead-quality";
import { emitActivityLog } from "./realtime";
import {
  enrichFromWebsiteUrl,
  type DuplicateCheckHooks,
  type ScrapedBusinessCandidate,
} from "./scraper";
import { slugifyBusiness, type WebsiteStatus } from "./types";

export type LinkedInRolePreset =
  | "all"
  | "founder_owner"
  | "ceo_president"
  | "doctor_practice"
  | "partner_director";

const ROLE_BOOLEAN_CLAUSES: Record<LinkedInRolePreset, string> = {
  all: '("Founder" OR "Owner" OR "CEO" OR "Co-Founder" OR "President" OR "Managing Partner")',
  founder_owner: '("Founder" OR "Owner" OR "Co-Founder")',
  ceo_president: '("CEO" OR "President" OR "Managing Director")',
  doctor_practice: '("Dr." OR "Doctor" OR "DDS" OR "DMD" OR "MD" OR "Practice Owner")',
  partner_director: '("Managing Partner" OR "Partner" OR "Director" OR "Principal")',
};

const AGGREGATOR_DOMAINS = [
  "linkedin.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "tiktok.com",
  "youtube.com",
  "pinterest.com",
  "yelp.com",
  "yellowpages.com",
  "mapquest.com",
  "bbb.org",
  "indeed.com",
  "glassdoor.com",
  "zoominfo.com",
  "dnb.com",
  "crunchbase.com",
  "rocketreach.co",
  "signalhire.com",
  "apollo.io",
  "lusha.com",
  "contactout.com",
  "bizapedia.com",
  "opencorporates.com",
  "manta.com",
  "chamberofcommerce.com",
  "nextdoor.com",
  "angi.com",
  "angieslist.com",
  "thumbtack.com",
  "homeadvisor.com",
  "houzz.com",
  "healthgrades.com",
  "zocdoc.com",
  "webmd.com",
  "vitals.com",
  "avvo.com",
  "findlaw.com",
  "justia.com",
  "superlawyers.com",
  "wikipedia.org",
  "whitepages.com",
  "beenverified.com",
  "spokeo.com",
  "alignable.com",
  "patch.com",
  "reddit.com",
  "medium.com",
  "trustpilot.com",
  "tripadvisor.com",
  "yell.com",
  "checkatrade.com",
  "yellowpages.ca",
  "yellowpages.com.au",
  "truelocal.com.au",
  "hotfrog.com",
  "bark.com",
  "porch.com",
  "yellowpages-uae.com",
];

const INVALID_COMPANY_NAMES = new Set([
  "linkedin",
  "self-employed",
  "self employed",
  "freelance",
  "freelancer",
  "independent",
  "confidential",
  "retired",
  "private practice",
  "none",
  "n/a",
  "owner",
  "founder",
  "ceo",
  "president",
  "entrepreneur",
  "business owner",
]);

export interface ParsedLinkedInProfile {
  contactName: string;
  contactTitle: string;
  companyName: string;
  linkedinUrl: string;
  snippet: string;
}

function normalizeLinkedInProfileUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    if (!parsed.hostname.toLowerCase().includes("linkedin.com")) return null;
    const match = parsed.pathname.match(/^\/in\/([^/?#]+)/i);
    if (!match?.[1]) return null;
    return `https://www.linkedin.com/in/${match[1]}`;
  } catch {
    return null;
  }
}

function cleanPersonName(raw: string): string {
  const withoutCreds = raw
    .replace(/,?\s*\b(?:MBA|CPA|PMP|Esq\.?|PE|RN|NP|PA-C|FAGD|FACD|DDS|DMD|MD|DO|PhD|JD|CFP|CLU|ChFC)\b/gi, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/[|•·]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Keep Dr. prefix if present, support international accented names (José, François, Müller)
  const hasDr = /^Dr\.?\s+/i.test(withoutCreds);
  const body = withoutCreds.replace(/^Dr\.?\s+/i, "").trim();
  const words = body.split(/\s+/).filter((w) => /^[\p{L}][\p{L}'’.-]*$/u.test(w));
  if (words.length < 2 || words.length > 4) return "";
  const formatted = words.slice(0, Math.min(3, words.length)).join(" ");
  return hasDr ? `Dr. ${formatted}` : formatted;
}

function cleanCompanyCandidate(raw: string): string {
  const cleaned = raw
    .replace(/\s*\|\s*LinkedIn.*$/i, "")
    .replace(/\s*[-–—]\s*LinkedIn.*$/i, "")
    .replace(/[.,;:|•·]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length < 2 || cleaned.length > 85) return "";
  if (INVALID_COMPANY_NAMES.has(cleaned.toLowerCase())) return "";
  if (isRoleOrTitleOnlyName(cleaned)) return "";
  if (/^https?:\/\//i.test(cleaned)) return "";
  return cleaned;
}

export function parseLinkedInSearchResult(item: {
  title?: string;
  link?: string;
  snippet?: string;
}): ParsedLinkedInProfile | null {
  const linkedinUrl = item.link ? normalizeLinkedInProfileUrl(item.link) : null;
  if (!linkedinUrl) return null;

  const rawTitle = (item.title ?? "")
    .replace(/\s*\|\s*LinkedIn\s*$/i, "")
    .replace(/\s*[-–—]\s*LinkedIn\s*$/i, "")
    .trim();
  if (!rawTitle) return null;

  const snippet = (item.snippet ?? "").replace(/\s+/g, " ").trim();

  // Split LinkedIn title segments: usually "Full Name - Role - Company" or "Full Name - Role at Company"
  const segments = rawTitle
    .split(/\s+[-–—|]\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length === 0) return null;

  const contactName = cleanPersonName(segments[0]);
  if (!contactName) return null;

  let contactTitle = "";
  let companyName = "";

  if (segments.length >= 3) {
    contactTitle = segments[1].slice(0, 70);
    companyName = cleanCompanyCandidate(segments[2]);
  } else if (segments.length === 2) {
    const roleSeg = segments[1];
    const atMatch = roleSeg.match(/^(.+?)\s+(?:at|@|of|,)\s+(.+)$/i);
    if (atMatch) {
      contactTitle = atMatch[1].trim().slice(0, 70);
      companyName = cleanCompanyCandidate(atMatch[2]);
    } else {
      contactTitle = roleSeg.slice(0, 70);
    }
  }

  // Fallback: extract company name from Serper snippet ("Experience: Acme Corp ·", "Founder at Acme Corp", "Owner of Acme Corp")
  if (!companyName && snippet) {
    const snippetPatterns = [
      /\bExperience:\s*([^·•|.\n]{2,65})/i,
      /\b(?:Founder|Co-Founder|Owner|CEO|President|Managing Partner|Director|Principal)\s+(?:at|of|@)\s+([^·•|,.\n]{2,65})/i,
    ];
    for (const rx of snippetPatterns) {
      const m = snippet.match(rx);
      if (m?.[1]) {
        const candidate = cleanCompanyCandidate(m[1]);
        if (candidate) {
          companyName = candidate;
          break;
        }
      }
    }
  }

  if (!companyName) return null;

  return {
    contactName,
    contactTitle: contactTitle || "Founder / Owner",
    companyName,
    linkedinUrl,
    snippet,
  };
}

function isAggregatorHost(urlStr: string): boolean {
  try {
    const host = new URL(urlStr).hostname.toLowerCase().replace(/^www\./, "");
    return AGGREGATOR_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
  } catch {
    return true;
  }
}

async function findOfficialCompanyWebsiteViaSerper(params: {
  companyName: string;
  city: string;
  category: string;
  apiKey: string;
  countryGl?: string;
}): Promise<{ website: string | null; phone: string | null; address: string | null }> {
  try {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": params.apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: `"${params.companyName}" ${params.category ? `${params.category} ` : ""}${params.city}`,
        gl: params.countryGl || "us",
        hl: "en",
        num: 6,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return { website: null, phone: null, address: null };

    const data = (await res.json()) as {
      knowledgeGraph?: { website?: string; phone?: string; address?: string };
      organic?: Array<{ link?: string; title?: string }>;
    };

    const kgSite = data.knowledgeGraph?.website?.trim();
    if (kgSite && !isAggregatorHost(kgSite)) {
      return {
        website: kgSite.startsWith("http") ? kgSite : `https://${kgSite}`,
        phone: data.knowledgeGraph?.phone?.trim() || null,
        address: data.knowledgeGraph?.address?.trim() || null,
      };
    }

    for (const org of data.organic ?? []) {
      const link = org.link?.trim();
      if (!link || isAggregatorHost(link)) continue;
      try {
        const parsed = new URL(link);
        return {
          website: `${parsed.protocol}//${parsed.hostname}`,
          phone: data.knowledgeGraph?.phone?.trim() || null,
          address: data.knowledgeGraph?.address?.trim() || null,
        };
      } catch {
        continue;
      }
    }

    return { website: null, phone: null, address: null };
  } catch {
    return { website: null, phone: null, address: null };
  }
}

export async function scrapeViaLinkedInSerper(params: {
  category: string;
  city: string;
  count: number;
  countryCode?: string;
  roleFilter?: LinkedInRolePreset;
  apiKey: string;
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>;
  dedup?: DuplicateCheckHooks;
}): Promise<ScrapedBusinessCandidate[]> {
  const trimmedKey = params.apiKey.trim();
  if (!trimmedKey) {
    throw new ConfigurationError(
      'LinkedIn (Founders & Owners) search requires your FREE Serper.dev API key (2,500 free searches, no credit card). Get it at https://serper.dev and paste it into /settings.'
    );
  }

  const countryGl = (params.countryCode === "uk" ? "gb" : params.countryCode || "us").toLowerCase();
  const roleClause = ROLE_BOOLEAN_CLAUSES[params.roleFilter ?? "all"] ?? ROLE_BOOLEAN_CLAUSES.all;
  const cityShort = params.city.split(",")[0].trim();

  emitActivityLog({
    stage: 1,
    level: "info",
    message: `Searching public LinkedIn Founders & Owners (${countryGl.toUpperCase()}) for "${params.category}" in ${params.city} via Serper.dev...`,
  });

  const results: ScrapedBusinessCandidate[] = [];
  const seenProfileUrls = new Set<string>();
  const seenCompanies = new Set<string>();
  const maxPages = params.dedup?.requireEmail ? 4 : 2;

  for (let page = 1; page <= maxPages; page++) {
    if (results.length >= params.count) break;

    const query = `site:linkedin.com/in ${roleClause} "${params.category}" "${cityShort}"`;
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": trimmedKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: query,
        gl: countryGl,
        hl: "en",
        num: 10,
        page,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (page === 1) {
        throw new Error(
          `Serper.dev LinkedIn search failed (HTTP ${response.status}): ${errText.slice(0, 200)}`
        );
      }
      break;
    }

    const data = (await response.json()) as {
      organic?: Array<{ title?: string; link?: string; snippet?: string }>;
    };
    const items = data.organic ?? [];
    if (items.length === 0) break;

    for (const item of items) {
      if (results.length >= params.count) break;

      const parsed = parseLinkedInSearchResult(item);
      if (!parsed) continue;
      if (seenProfileUrls.has(parsed.linkedinUrl)) continue;
      seenProfileUrls.add(parsed.linkedinUrl);

      const compKey = parsed.companyName.toLowerCase();
      if (seenCompanies.has(compKey)) continue;
      seenCompanies.add(compKey);

      const preCheck = params.dedup?.checkPreCrawl?.({
        businessName: parsed.companyName,
        city: params.city,
      });
      if (preCheck?.isDuplicate) {
        params.dedup?.onSkipped?.(parsed.companyName, preCheck.reason || "duplicate business");
        continue;
      }

      emitActivityLog({
        stage: 2,
        level: "info",
        message: `Found LinkedIn decision-maker ${parsed.contactName} (${parsed.contactTitle}) at ${parsed.companyName} — locating official website...`,
      });

      const webLookup = await findOfficialCompanyWebsiteViaSerper({
        companyName: parsed.companyName,
        city: params.city,
        category: params.category,
        apiKey: trimmedKey,
        countryGl,
      });

      const existingWebsite = webLookup.website;

      if (params.dedup?.requireEmail && !existingWebsite) {
        params.dedup.onNoEmailSkipped?.(parsed.companyName);
        continue;
      }

      if (existingWebsite) {
        const preSiteCheck = params.dedup?.checkPreCrawl?.({
          businessName: parsed.companyName,
          city: params.city,
          existingWebsite,
          phone: webLookup.phone,
        });
        if (preSiteCheck?.isDuplicate) {
          params.dedup?.onSkipped?.(
            parsed.companyName,
            preSiteCheck.reason || "duplicate website"
          );
          continue;
        }
      }

      const siteData = existingWebsite
        ? await enrichFromWebsiteUrl(existingWebsite, { businessName: parsed.companyName })
        : null;
      const extractedEmail = siteData?.extractedEmail ?? null;

      if (params.dedup?.requireEmail && !extractedEmail) {
        params.dedup.onNoEmailSkipped?.(parsed.companyName);
        continue;
      }

      const cleanedName = cleanScrapedBusinessName({
        rawName: parsed.companyName,
        existingWebsite,
        extractedEmail,
        scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
        fallbackCategory: params.category,
      });

      const websiteStatus: WebsiteStatus = existingWebsite ? "NEEDS_REDESIGN" : "NO_WEBSITE";
      const candidate: ScrapedBusinessCandidate = {
        slug: slugifyBusiness(cleanedName, params.city),
        businessName: cleanedName,
        category: params.category,
        city: params.city,
        address: webLookup.address ?? params.city,
        phone: webLookup.phone,
        rating: 0,
        reviewCount: 0,
        reviewsSummary: [],
        existingWebsite,
        extractedEmail,
        emailSource: siteData?.emailSource ?? null,
        contactName: parsed.contactName,
        contactTitle: parsed.contactTitle,
        linkedinUrl: parsed.linkedinUrl,
        facebookUrl: siteData?.facebookUrl ?? null,
        instagramUrl: siteData?.instagramUrl ?? null,
        businessDescription:
          siteData?.businessDescription ??
          `${parsed.contactName} (${parsed.contactTitle}) — ${parsed.snippet}`.slice(0, 360),
        scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
        scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
        websitePainPoints: siteData?.websitePainPoints ?? null,
        brandDna: siteData?.brandDna ?? null,
        websiteStatus,
        sourceProvider: "linkedin_serper",
      };

      const postCheck = params.dedup?.checkPostCrawl?.(candidate);
      if (postCheck?.isDuplicate) {
        params.dedup?.onSkipped?.(parsed.companyName, postCheck.reason || "duplicate email");
        continue;
      }

      results.push(candidate);
      if (params.onCandidate) await params.onCandidate(candidate);
    }
  }

  return results;
}
