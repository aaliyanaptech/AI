import {
  classifyEmailInboxType,
  normalizeOfferTrack,
  OFFER_PROFILES,
  resolveLeadCountry,
  type OfferTrack,
  type TargetCountryCode,
} from "./offer-country";
import type { WebsitePainPointAudit, WebsiteStatus } from "./types";

const ROLE_ONLY_WORDS = new Set([
  "founder",
  "co-founder",
  "cofounder",
  "owner",
  "ceo",
  "cfo",
  "coo",
  "cto",
  "president",
  "vice",
  "vp",
  "managing",
  "partner",
  "director",
  "principal",
  "chief",
  "executive",
  "officer",
  "general",
  "manager",
  "broker",
  "agent",
  "consultant",
  "advisor",
  "specialist",
  "contractor",
  "dentist",
  "doctor",
  "attorney",
  "lawyer",
  "architect",
  "operator",
  "proprietor",
  "president",
  "chairman",
  "head",
  "lead",
  "senior",
  "and",
  "of",
  "at",
  "the",
  "&",
  "/",
  "-",
  ",",
  "business",
  "practice",
  "self-employed",
  "freelance",
  "independent",
]);

/**
 * Returns true if a string is purely a job title / role (e.g. "Managing Partner and Founder",
 * "Owner & CEO", "Co-Founder / President") rather than a real company name.
 */
export function isRoleOrTitleOnlyName(raw: string | null | undefined): boolean {
  const s = (raw ?? "").trim();
  if (!s || s.length < 2) return true;
  const tokens = s
    .toLowerCase()
    .replace(/[|•·(),.:;]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return true;
  const nonRoleTokens = tokens.filter((t) => !ROLE_ONLY_WORDS.has(t));
  return nonRoleTokens.length === 0;
}

/**
 * Derives a clean human-readable company name from a domain or website title
 * when a scraped/LinkedIn title accidentally captured a job role instead of a company name.
 */
export function humanizeDomainToBusinessName(urlOrHost: string | null | undefined): string {
  const raw = (urlOrHost ?? "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = parsed.hostname.replace(/^www\./i, "");
    const base = host.split(".")[0] ?? "";
    if (!base || base.length < 2) return "";
    // Split hyphenated or camel-cased domains nicely
    return base
      .replace(/[-_]+/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  } catch {
    return "";
  }
}

export function cleanScrapedBusinessName(params: {
  businessName?: string;
  rawName?: string;
  existingWebsite?: string | null;
  extractedEmail?: string | null;
  scrapedPageTitle?: string | null;
  fallbackCategory?: string | null;
}): string {
  const original = (params.businessName ?? params.rawName ?? "").replace(/\s+/g, " ").trim();
  if (original && !isRoleOrTitleOnlyName(original)) {
    return original;
  }

  // Try first segment of scraped HTML <title> (e.g. "Acme Roofing | Austin, TX" -> "Acme Roofing")
  const title = (params.scrapedPageTitle ?? "").trim();
  if (title) {
    const firstPart = title
      .split(/\s*[|–—-]\s*/)[0]
      ?.replace(/^(?:home|welcome to|official site of)\s+/i, "")
      .trim();
    if (
      firstPart &&
      firstPart.length >= 2 &&
      firstPart.length <= 65 &&
      !isRoleOrTitleOnlyName(firstPart) &&
      !/^(?:home|index|welcome|untitled|404|error|login)$/i.test(firstPart)
    ) {
      return firstPart;
    }
  }

  const fromDomain = humanizeDomainToBusinessName(params.existingWebsite);
  if (fromDomain && !isRoleOrTitleOnlyName(fromDomain)) {
    return fromDomain;
  }

  const emailDomain = (params.extractedEmail ?? "").split("@")[1]?.trim();
  if (emailDomain && !/^(gmail|yahoo|outlook|hotmail|icloud|aol|proton|live)\./i.test(emailDomain)) {
    const fromEmail = humanizeDomainToBusinessName(emailDomain);
    if (fromEmail && !isRoleOrTitleOnlyName(fromEmail)) {
      return fromEmail;
    }
  }

  return original || params.fallbackCategory?.trim() || "Local Business";
}

export interface LeadQualityResult {
  score: number; // 0..100
  tier: "gold" | "warm" | "low";
  reasons: string[];
}

export type GoldLeadScoreInput = {
  businessName?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  websiteStatus?: WebsiteStatus | string | null;
  existingWebsite?: string | null;
  extractedEmail?: string | null;
  contactName?: string | null;
  phone?: string | null;
  mxValid?: boolean | null;
  websitePainPoints?: WebsitePainPointAudit | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  linkedinUrl?: string | null;
};

/**
 * Deterministic 0-100 Gold-Lead Quality Evaluator returning score, tier, and top reasons.
 */
export function evaluateGoldLeadQuality(input: GoldLeadScoreInput): LeadQualityResult {
  let score = 20;
  const reasons: string[] = [];

  // 1. Email & Direct Decision-Maker Reachability (up to +32)
  const email = (input.extractedEmail ?? "").trim();
  if (email) {
    if (input.mxValid === false) {
      score -= 18;
      reasons.push("Dead/typo email domain");
    } else {
      const inboxType = classifyEmailInboxType(email, input.contactName);
      if (inboxType === "owner_direct") {
        score += 28;
        reasons.push("Owner-direct inbox");
      } else {
        score += 14;
        reasons.push("Verified email");
      }
    }
  } else {
    reasons.push("No email yet");
  }

  if (input.contactName?.trim()) {
    score += 6;
    reasons.push("Named decision maker");
  }

  // 2. Website Upgrade Opportunity (up to +24)
  if (input.websiteStatus === "NO_WEBSITE" || !input.existingWebsite) {
    score += 22;
    reasons.push("No website (high urgency)");
  } else if (input.websitePainPoints) {
    const pp = input.websitePainPoints;
    let gapPts = 0;
    if (!pp.hasHttps) gapPts += 7;
    if (!pp.hasViewportMeta) gapPts += 7;
    if (!pp.hasQuoteForm) gapPts += 6;
    if (!pp.hasPhoneLink) gapPts += 4;
    if (pp.loadTimeMs && pp.loadTimeMs >= 2500) gapPts += 5;
    score += Math.min(24, gapPts);
    if (gapPts >= 10) reasons.push("Clear website conversion gaps");
  } else {
    score += 8;
  }

  // 3. Business Revenue Proxy: Reviews & Rating (up to +18)
  const rating = Number(input.rating ?? 0);
  const reviews = Number(input.reviewCount ?? 0);
  if (rating >= 4.4 && reviews >= 15) {
    score += 18;
    reasons.push(`${rating.toFixed(1)}★ (${reviews} reviews)`);
  } else if (rating >= 4.0 && reviews >= 5) {
    score += 11;
  } else if (reviews > 0) {
    score += 5;
  }

  // 4. Multi-Channel Reachability (Phone / LinkedIn / FB / IG — up to +10)
  if (input.phone?.trim()) score += 4;
  if (input.linkedinUrl?.trim()) score += 3;
  if (input.facebookUrl?.trim() || input.instagramUrl?.trim()) score += 3;

  // Penalty for dirty role-only company name
  if (input.businessName && isRoleOrTitleOnlyName(input.businessName)) {
    score -= 15;
    reasons.push("Needs company name cleanup");
  }

  const finalScore = Math.max(0, Math.min(100, Math.round(score)));
  const tier: LeadQualityResult["tier"] =
    finalScore >= 75 ? "gold" : finalScore >= 50 ? "warm" : "low";

  return { score: finalScore, tier, reasons: reasons.slice(0, 4) };
}

export function computeGoldLeadScore(input: GoldLeadScoreInput): number {
  return evaluateGoldLeadQuality(input).score;
}

/**
 * Formats a phone number into E.164 digits (without "+") for wa.me links.
 */
export function formatPhoneForWhatsApp(
  phone: string | null | undefined,
  targetCountry?: TargetCountryCode | string | null,
  city?: string | null
): string | null {
  const raw = (phone ?? "").trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 8) return null;

  if (raw.startsWith("+")) {
    return digits.length >= 10 && digits.length <= 15 ? digits : null;
  }

  const country = resolveLeadCountry(targetCountry, city).code;
  if (country === "us" || country === "ca") {
    if (digits.length === 10) return `1${digits}`;
    if (digits.length === 11 && digits.startsWith("1")) return digits;
    return digits.length >= 10 && digits.length <= 15 ? digits : null;
  }
  if (country === "gb") {
    if (digits.startsWith("44")) return digits;
    return `44${digits.replace(/^0+/, "")}`;
  }
  if (country === "au") {
    if (digits.startsWith("61")) return digits;
    return `61${digits.replace(/^0+/, "")}`;
  }
  if (country === "ae") {
    if (digits.startsWith("971")) return digits;
    return `971${digits.replace(/^0+/, "")}`;
  }
  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/**
 * Builds a 1-click WhatsApp Business link (works seamlessly with Sonetel US WhatsApp Business
 * or any phone/desktop WhatsApp) with a crisp, human, non-spammy pitch message.
 */
export function buildWhatsAppPitchUrl(params: {
  phone: string | null | undefined;
  businessName: string;
  contactName?: string | null;
  demoUrl?: string | null;
  compareUrl?: string | null;
  offerType?: OfferTrack | string | null;
  targetCountry?: TargetCountryCode | string | null;
  city?: string | null;
  agencyName?: string | null;
}): string | null {
  const waDigits = formatPhoneForWhatsApp(params.phone, params.targetCountry, params.city);
  if (!waDigits) return null;

  const first = (params.contactName ?? "").trim().split(/\s+/)[0];
  const greeting = first && first.length >= 2 ? `Hi ${first},` : `Hi ${params.businessName} team,`;
  const offer = OFFER_PROFILES[normalizeOfferTrack(params.offerType)];
  const linkToShare = params.compareUrl || params.demoUrl || "";

  const text = linkToShare
    ? `${greeting} I put together a quick ${offer.dmPreviewLabel} for ${params.businessName} — thought you might like seeing how it looks: ${linkToShare}\n\nNo pressure at all, happy to tweak anything if you like it.`
    : `${greeting} Quick question — are you taking on new customers at ${params.businessName} this month? I mocked up a quick ${offer.dmNoDemoHook} for you and can share the link if relevant.`;

  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}

export interface ObjectionReplyTemplate {
  id: string;
  label: string;
  tag: string;
  subject: string;
  body: string;
}

/**
 * 1-Click Proven Human Objection-Handling Playbook for the Lead Inspector Thread Composer.
 */
export function buildObjectionPlaybook(params: {
  businessName: string;
  contactName?: string | null;
  demoUrl?: string | null;
  compareUrl?: string | null;
  pitchUrl?: string | null;
  proposalUrl?: string | null;
  bookingLink?: string | null;
  agencyName?: string | null;
  offerType?: OfferTrack | string | null;
  targetCountry?: TargetCountryCode | string | null;
  city?: string | null;
}): ObjectionReplyTemplate[] {
  const first = (params.contactName ?? "").trim().split(/\s+/)[0];
  const greeting = first && first.length >= 2 ? `Hi ${first},` : `Hi ${params.businessName} team,`;
  const agency = (params.agencyName ?? "").trim() || "Our team";
  const offer = OFFER_PROFILES[normalizeOfferTrack(params.offerType)];
  const country = resolveLeadCountry(params.targetCountry, params.city);
  const starterPrice = Math.round(offer.usdProposalTiers[0].usd * country.priceMultiplier);
  const starterStr = `${country.currencySymbol}${starterPrice.toLocaleString()}`;
  const linkLine = params.proposalUrl
    ? `Here is the quick breakdown with exact tiers & timelines: ${params.proposalUrl}`
    : params.demoUrl
      ? `Here is the live preview again: ${params.demoUrl}`
      : "";
  const bookLine = params.bookingLink
    ? `If it's easier, grab any 10-min slot here: ${params.bookingLink}`
    : "Happy to jump on a quick 10-minute call tomorrow or Thursday if helpful.";

  return [
    {
      id: "pricing",
      label: '"How much?"',
      tag: "Soft Pricing",
      subject: `Re: ${params.businessName} — quick pricing`,
      body: `${greeting}\n\nMost ${offer.shortBadge.toLowerCase()} builds like this start around ${starterStr} one-time (everything hosted, mobile-ready, and live on your domain in 48–72 hours — zero monthly lock-in).\n\n${linkLine}\n\nWould you like me to customize the colors/services on the preview first so you can see it 100% tailored before deciding?\n\nBest,\n${agency}`,
    },
    {
      id: "has_agency",
      label: '"Already have a web guy"',
      tag: "Low-Friction",
      subject: `Re: ${params.businessName}`,
      body: `${greeting}\n\nTotally respect that — glad you already have someone helping!\n\nFeel free to keep the live concept we made for ${params.businessName}${params.compareUrl ? ` (${params.compareUrl})` : params.demoUrl ? ` (${params.demoUrl})` : ""} as free inspiration for your team. If you ever want a fast second pair of hands on a landing page or automation upgrade, just reply here.\n\nWishing you a great week,\n${agency}`,
    },
    {
      id: "more_info",
      label: '"Send more info"',
      tag: "Audit + Pitch",
      subject: `Re: ${params.businessName} preview & audit`,
      body: `${greeting}\n\nSure thing — here's everything in one spot (takes under 60 seconds to scan):\n${params.compareUrl ? `- Side-by-side Before vs After audit: ${params.compareUrl}\n` : ""}${params.pitchUrl ? `- 25-second walkthrough: ${params.pitchUrl}\n` : ""}${params.demoUrl ? `- Live interactive demo: ${params.demoUrl}\n` : ""}${params.proposalUrl ? `- Options & pricing: ${params.proposalUrl}\n` : ""}\nLet me know what stands out or if you'd like any tweaks!\n\nBest,\n${agency}`,
    },
    {
      id: "busy_later",
      label: '"Not right now / busy"',
      tag: "30-Day Keep Warm",
      subject: `Re: ${params.businessName}`,
      body: `${greeting}\n\nCompletely understand — sounds like you're slammed with jobs right now, which is a great problem to have!\n\nI'll keep the ${params.businessName} preview live for you and won't bug you this month. Mind if I check back in 3–4 weeks when things calm down a bit?\n\nBest,\n${agency}`,
    },
    {
      id: "book_call",
      label: '"Let\'s talk / Call"',
      tag: "Close Call",
      subject: `Re: Quick 10-min walkthrough for ${params.businessName}`,
      body: `${greeting}\n\nSounds great — excited to walk you through it and customize it around ${params.businessName}.\n\n${bookLine}\n\nAlso feel free to reply with a time + phone number that works best for you and I'll ring you right then.\n\nBest,\n${agency}`,
    },
  ];
}
