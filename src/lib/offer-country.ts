export type OfferTrack = "website" | "erp_system" | "ai_automation" | "client_portal";

export type TargetCountryCode = "us" | "ca" | "gb" | "au" | "ae";

export interface CountryProfile {
  code: TargetCountryCode;
  name: string;
  shortLabel: string;
  serperGl: string;
  currencyCode: string;
  currencySymbol: string;
  priceMultiplier: number; // Relative display scaling from USD baseline
  regionLabel: string;
  defaultRegionCode: string;
  defaultCity: string;
  toneGuidance: string;
  spellingNote: string;
  searchSuffix: string;
}

export interface OfferProfile {
  id: OfferTrack;
  label: string;
  shortBadge: string;
  tagline: string;
  demoAssetNoun: string;
  claimHeadlinePrefix: string;
  claimCtaLabel: string;
  emailSubjectExamples: string[];
  dmPreviewLabel: string;
  dmNoDemoHook: string;
  usdProposalTiers: [
    { id: string; name: string; usd: number; turnaround: string; tagline: string; deliverables: string[] },
    { id: string; name: string; usd: number; turnaround: string; tagline: string; deliverables: string[] },
    { id: string; name: string; usd: number; turnaround: string; tagline: string; deliverables: string[] },
  ];
}

export const COUNTRY_PROFILES: Record<TargetCountryCode, CountryProfile> = {
  us: {
    code: "us",
    name: "United States",
    shortLabel: "US",
    serperGl: "us",
    currencyCode: "USD",
    currencySymbol: "$",
    priceMultiplier: 1,
    regionLabel: "US State",
    defaultRegionCode: "TX",
    defaultCity: "Austin",
    toneGuidance:
      "Direct, concise, ROI-focused American business tone — friendly, practical, zero fluff.",
    spellingNote: "Use US English spelling (optimize, customize, inquiries, color).",
    searchSuffix: "USA",
  },
  ca: {
    code: "ca",
    name: "Canada",
    shortLabel: "CA",
    serperGl: "ca",
    currencyCode: "CAD",
    currencySymbol: "C$",
    priceMultiplier: 1.35,
    regionLabel: "Province",
    defaultRegionCode: "ON",
    defaultCity: "Toronto",
    toneGuidance:
      "Warm, collaborative, practical Canadian business tone — grounded, polite, low-pressure, results-oriented.",
    spellingNote: "Use Canadian English spelling (customise/customize, local Canadian market feel, C$ CAD pricing).",
    searchSuffix: "Canada",
  },
  gb: {
    code: "gb",
    name: "United Kingdom",
    shortLabel: "UK",
    serperGl: "gb",
    currencyCode: "GBP",
    currencySymbol: "£",
    priceMultiplier: 0.8,
    regionLabel: "UK Region",
    defaultRegionCode: "LDN",
    defaultCity: "London",
    toneGuidance:
      "Polite, understated, non-pushy British business tone — respectful of their time, zero hype, soft low-friction question.",
    spellingNote:
      "Use British English spelling (enquiries, optimise, customise, colour, postcode, £ GBP pricing).",
    searchSuffix: "UK",
  },
  au: {
    code: "au",
    name: "Australia",
    shortLabel: "AU",
    serperGl: "au",
    currencyCode: "AUD",
    currencySymbol: "A$",
    priceMultiplier: 1.5,
    regionLabel: "State / Territory",
    defaultRegionCode: "NSW",
    defaultCity: "Sydney",
    toneGuidance:
      "Straightforward, friendly, no-nonsense Australian business tone — clear value, zero corporate fluff.",
    spellingNote: "Use Australian English spelling (enquiries, optimise, customise, A$ AUD pricing).",
    searchSuffix: "Australia",
  },
  ae: {
    code: "ae",
    name: "United Arab Emirates",
    shortLabel: "UAE",
    serperGl: "ae",
    currencyCode: "AED",
    currencySymbol: "AED ",
    priceMultiplier: 3.65,
    regionLabel: "Emirate",
    defaultRegionCode: "DXB",
    defaultCity: "Dubai",
    toneGuidance:
      "Polished, executive, fast-turnaround UAE business tone — clear ROI, white-glove delivery.",
    spellingNote: "Use crisp international English with AED pricing.",
    searchSuffix: "UAE",
  },
};

export const OFFER_PROFILES: Record<OfferTrack, OfferProfile> = {
  website: {
    id: "website",
    label: "Custom Website",
    shortBadge: "Website",
    tagline: "Adaptive 5-engine interactive web presence & conversion redesigns",
    demoAssetNoun: "custom live website preview",
    claimHeadlinePrefix: "Custom Preview for",
    claimCtaLabel: "Claim This Website",
    emailSubjectExamples: [
      "quick question about {business}",
      "{business} homepage idea",
    ],
    dmPreviewLabel: "live site preview",
    dmNoDemoHook: "quick mobile/quote site idea",
    usdProposalTiers: [
      {
        id: "starter",
        name: "Launch Website",
        usd: 499,
        turnaround: "48 Hours",
        tagline: "Launch your custom mobile-first site on your domain in 48 hours",
        deliverables: [
          "Bespoke interactive landing page built for your exact trade",
          "Connected to your domain with SSL & sub-1s edge speed",
          "1-tap Click-to-Call & instant quote email alerts",
          "Mobile conversion optimization & local SEO tags",
        ],
      },
      {
        id: "growth",
        name: "Growth + Local SEO",
        usd: 999,
        turnaround: "3–4 Days",
        tagline: "Built to rank higher locally and convert more searchers into callers",
        deliverables: [
          "Everything in Launch + interactive quote/cost estimator",
          "Google Reviews trust showcase & conversion blocks",
          "Local SEO schema markup & Google Business alignment",
          "Booking calendar + instant SMS/email lead routing",
          "30 days priority copy & media updates",
        ],
      },
      {
        id: "partner",
        name: "Full Digital Partner",
        usd: 1499,
        turnaround: "5 Days",
        tagline: "Multi-page experience with ongoing hosting, backups & conversion care",
        deliverables: [
          "Complete multi-section custom web experience",
          "Managed fast hosting, SSL, backups & uptime monitoring",
          "Monthly speed & conversion tune-ups + priority edits",
          "Direct senior engineering support channel",
        ],
      },
    ],
  },
  erp_system: {
    id: "erp_system",
    label: "Custom ERP & Billing",
    shortBadge: "ERP System",
    tagline: "Bespoke inventory, yard/order dispatch, PO & billing software",
    demoAssetNoun: "interactive ERP & billing portal prototype",
    claimHeadlinePrefix: "Custom ERP Prototype for",
    claimCtaLabel: "Book ERP Walkthrough",
    emailSubjectExamples: [
      "quick question about {business}'s inventory & billing",
      "{business} order & stock workflow",
    ],
    dmPreviewLabel: "interactive ERP & billing demo",
    dmNoDemoHook: "custom inventory & billing idea",
    usdProposalTiers: [
      {
        id: "mvp",
        name: "Core Inventory & Billing MVP",
        usd: 3500,
        turnaround: "2–3 Weeks",
        tagline: "Replace spreadsheets & manual order sheets with one live operational hub",
        deliverables: [
          "Real-time inventory / job tracking dashboard with low-stock alerts",
          "1-click customer quote, purchase order & PDF invoice generator",
          "Role-based staff login (office, yard/warehouse, management)",
          "CSV import of your existing SKU/product list + team onboarding",
        ],
      },
      {
        id: "full_erp",
        name: "Full Custom ERP & Dispatch Suite",
        usd: 7500,
        turnaround: "4–6 Weeks",
        tagline: "End-to-end stock, dispatch, customer accounts, and accounting sync",
        deliverables: [
          "Everything in Core MVP + multi-warehouse / yard bin tracking",
          "Delivery & dispatch scheduling with live order status updates",
          "QuickBooks / Xero / Stripe billing sync & automated payment reminders",
          "Customer self-service reorder & invoice history portal",
          "60 days post-launch engineering support & adjustments",
        ],
      },
      {
        id: "enterprise",
        name: "Multi-Branch Enterprise ERP",
        usd: 14500,
        turnaround: "6–10 Weeks",
        tagline: "Custom multi-location architecture with barcode/mobile apps & BI reporting",
        deliverables: [
          "Multi-location stock transfers, supplier PO automation & margin analytics",
          "Mobile tablet/phone companion interface for yard & field staff",
          "Custom API integrations with existing accounting/EDI/shipping tools",
          "Dedicated SLA, automated daily backups & priority support",
        ],
      },
    ],
  },
  ai_automation: {
    id: "ai_automation",
    label: "AI Automation & Agents",
    shortBadge: "AI Auto",
    tagline: "24/7 AI receptionist, missed-call text-back, lead qualification & CRM sync",
    demoAssetNoun: "interactive 24/7 AI receptionist & automation preview",
    claimHeadlinePrefix: "AI Automation Preview for",
    claimCtaLabel: "Test & Launch AI Agent",
    emailSubjectExamples: [
      "quick question about after-hours leads at {business}",
      "automating quote follow-ups for {business}",
    ],
    dmPreviewLabel: "24/7 AI lead-booking demo",
    dmNoDemoHook: "24/7 AI lead & booking workflow",
    usdProposalTiers: [
      {
        id: "starter_ai",
        name: "24/7 AI Lead Capture Bot",
        usd: 1500,
        turnaround: "5 Days",
        tagline: "Respond to every web & after-hours enquiry in under 15 seconds",
        deliverables: [
          "Custom-trained AI web receptionist knowing your exact services & pricing rules",
          "Instant lead qualification & direct calendar booking integration",
          "Automated instant email/SMS summary routed to your team",
          "Zero missed after-hours enquiries + live conversation dashboard",
        ],
      },
      {
        id: "growth_ai",
        name: "Full AI Sales & Follow-Up Engine",
        usd: 2900,
        turnaround: "10 Days",
        tagline: "Missed-call text-back, automated quote follow-ups & Google review engine",
        deliverables: [
          "Everything in 24/7 AI Lead Capture + Missed-Call Instant SMS Back",
          "Automated 7-day quote follow-up sequence so warm leads never go cold",
          "Automated post-job Google review request workflow",
          "Full two-way sync with HubSpot / Jobber / ServiceTitan / Google Sheets",
          "30 days prompt tuning & conversion optimization",
        ],
      },
      {
        id: "scale_ai",
        name: "Autonomous AI Voice & Ops Suite",
        usd: 4900,
        turnaround: "2–3 Weeks",
        tagline: "AI inbound voice receptionist + multi-channel WhatsApp/SMS/CRM automation",
        deliverables: [
          "Natural AI Voice Agent answering overflow & after-hours phone calls",
          "Multi-channel qualification across Web, SMS, Email & WhatsApp",
          "Automated estimate generation, job dispatching & reminder workflows",
          "Monthly KPI reporting & dedicated automation engineer",
        ],
      },
    ],
  },
  client_portal: {
    id: "client_portal",
    label: "Client Portal & App",
    shortBadge: "Portal App",
    tagline: "Branded customer portal, live job tracking, online booking & invoicing",
    demoAssetNoun: "interactive client portal & booking app prototype",
    claimHeadlinePrefix: "Client Portal Prototype for",
    claimCtaLabel: "Claim This Portal",
    emailSubjectExamples: [
      "client portal idea for {business}",
      "quick idea for {business}'s bookings & updates",
    ],
    dmPreviewLabel: "interactive client portal demo",
    dmNoDemoHook: "branded client portal & booking idea",
    usdProposalTiers: [
      {
        id: "portal_core",
        name: "Branded Booking & Status Portal",
        usd: 2400,
        turnaround: "10 Days",
        tagline: "Give every customer a sleek login to book, track progress & view quotes",
        deliverables: [
          "White-label web portal on your own subdomain (portal.yourdomain.com)",
          "Live step-by-step job / order status tracker reducing status-check calls",
          "Online appointment booking, rescheduling & automated reminders",
          "Mobile-friendly PWA ready for iOS & Android home screens",
        ],
      },
      {
        id: "portal_pro",
        name: "Full Client Portal + Online Billing",
        usd: 4800,
        turnaround: "3 Weeks",
        tagline: "Add 1-click estimate approvals, Stripe invoices & file sharing",
        deliverables: [
          "Everything in Core Portal + digital quote e-signature approvals",
          "Online Stripe / card invoice payments & recurring billing support",
          "Secure photo, proof, and document sharing per client job",
          "Staff admin console with automated email/SMS client notifications",
          "45 days priority post-launch support",
        ],
      },
      {
        id: "portal_suite",
        name: "Custom Mobile + Field Operations Suite",
        usd: 8900,
        turnaround: "5–6 Weeks",
        tagline: "Customer app + field crew dispatch app synced in real time",
        deliverables: [
          "Customer self-service portal + technician/staff mobile interface",
          "Real-time job photos, check-ins, signatures & instant invoicing",
          "CRM & accounting integration + executive revenue dashboard",
          "Dedicated hosting, monitoring & SLA support",
        ],
      },
    ],
  },
};

export function normalizeOfferTrack(raw?: string | null): OfferTrack {
  if (
    raw === "erp_system" ||
    raw === "ai_automation" ||
    raw === "client_portal" ||
    raw === "website"
  ) {
    return raw;
  }
  return "website";
}

export function normalizeCountryCode(raw?: string | null): TargetCountryCode {
  const s = (raw ?? "").trim().toLowerCase();
  if (s === "ca" || s === "canada") return "ca";
  if (s === "gb" || s === "uk" || s === "united kingdom") return "gb";
  if (s === "au" || s === "australia") return "au";
  if (s === "ae" || s === "uae" || s === "dubai") return "ae";
  return "us";
}

/** Infers country automatically from city string ONLY when targetCountry is missing/empty; respects explicit "us" too! */
export function resolveLeadCountry(
  targetCountry?: string | null,
  city?: string | null
): CountryProfile {
  const explicit = (targetCountry ?? "").trim().toLowerCase();
  if (explicit === "us" || explicit === "ca" || explicit === "gb" || explicit === "au" || explicit === "ae") {
    return COUNTRY_PROFILES[explicit];
  }

  const c = (city ?? "").toLowerCase();
  if (
    /\b(uk|united kingdom|england|scotland|wales|london|manchester|birmingham|leeds|bristol|edinburgh|glasgow|liverpool|sheffield|newcastle|cardiff|belfast|oxford|cambridge)\b/.test(
      c
    ) &&
    !/\b(al|alabama|tx|oh|ky|on|ontario|ca|usa)\b/.test(c)
  ) {
    return COUNTRY_PROFILES.gb;
  }
  if (
    /\b(canada|ontario|quebec|british columbia|alberta|manitoba|nova scotia|saskatchewan|toronto|vancouver|calgary|edmonton|montreal|ottawa|mississauga|winnipeg|halifax|victoria)\b/.test(
      c
    ) ||
    /,\s*(on|bc|ab|qc|mb|ns|sk|nb|nl|pe)\b/i.test(city ?? "")
  ) {
    return COUNTRY_PROFILES.ca;
  }
  if (
    /\b(australia|sydney|melbourne|brisbane|perth|adelaide|gold coast|canberra|nsw|qld|vic)\b/.test(
      c
    )
  ) {
    return COUNTRY_PROFILES.au;
  }
  if (/\b(uae|dubai|abu dhabi|sharjah|united arab emirates)\b/.test(c)) {
    return COUNTRY_PROFILES.ae;
  }

  return COUNTRY_PROFILES[normalizeCountryCode(targetCountry)];
}

export function formatLocalCurrencyPrice(usdAmount: number, country: CountryProfile): string {
  const raw = usdAmount * country.priceMultiplier;
  // Round cleanly to agency-friendly price points (nearest 50 for >1000, nearest 10 otherwise)
  const rounded =
    raw >= 2000
      ? Math.round(raw / 100) * 100
      : raw >= 500
        ? Math.round(raw / 50) * 50
        : Math.round(raw / 10) * 10;
  return `${country.currencySymbol}${rounded.toLocaleString()}`;
}

function cleanShortBusinessName(raw: string, maxLen: number): string {
  const base = raw.split(/[|–—]/)[0].trim();
  if (base.length <= maxLen) return base;
  const words = base.split(/\s+/);
  let out = "";
  for (const w of words) {
    const candidate = out ? `${out} ${w}` : w;
    if (candidate.length > maxLen) break;
    out = candidate;
  }
  const cleaned = (out || words[0].slice(0, maxLen))
    .replace(/[\s,&+\-]+$/g, "")
    .replace(/\b(and|of|the|for)$/i, "")
    .trim();
  return cleaned || base.slice(0, maxLen).trim();
}

/**
 * Generates a punchy, human LinkedIn DM / Connection Note strictly capped at <= 200 characters
 * (so it ALWAYS fits LinkedIn's 200-character free connection note limit cleanly without truncation!).
 */
export function buildShortLinkedInDm(params: {
  businessName: string;
  contactName?: string | null;
  demoUrl?: string | null;
  offerType?: string | null;
  targetCountry?: string | null;
  city?: string | null;
  maxChars?: number;
}): string {
  const limit = params.maxChars ?? 200;
  const offer = OFFER_PROFILES[normalizeOfferTrack(params.offerType)];
  const country = resolveLeadCountry(params.targetCountry, params.city);
  const firstName = params.contactName?.replace(/^Dr\.\s+/i, "").split(/\s+/)[0];
  const greet = params.contactName
    ? params.contactName.startsWith("Dr.")
      ? `Hi ${params.contactName.split(/\s+/).slice(0, 2).join(" ")}`
      : `Hi ${firstName}`
    : "Hi there";

  const shortBiz = cleanShortBusinessName(params.businessName, 26);
  const tinyBiz = cleanShortBusinessName(params.businessName, 18);

  const demo = (params.demoUrl ?? "").trim();

  if (demo) {
    const full =
      country.code === "gb"
        ? `${greet}, built a quick ${offer.dmPreviewLabel} for ${shortBiz}. Sharing it here too in case my email got buried: ${demo}`
        : `${greet} — built a quick ${offer.dmPreviewLabel} for ${shortBiz} & emailed it over. Dropping the link here too: ${demo}`;
    if (full.length <= limit) return full;

    const medium = `${greet} — mocked up a live ${offer.dmPreviewLabel} for ${shortBiz}. Quick look: ${demo}`;
    if (medium.length <= limit) return medium;

    const compact = `${greet} — built a quick preview for ${shortBiz}: ${demo}`;
    if (compact.length <= limit) return compact;

    const minimal = `${greet} — preview for ${tinyBiz}: ${demo}`;
    if (minimal.length <= limit) return minimal;

    return `${greet} — quick preview: ${demo}`.slice(0, limit);
  }

  const ask =
    country.code === "gb"
      ? `${greet}, noticed a couple quick wins for ${shortBiz} and put together a ${offer.dmNoDemoHook}. Happy to send the preview link over if useful?`
      : `${greet} — spotted a couple quick wins for ${shortBiz} and mocked up a ${offer.dmNoDemoHook}. Mind if I send the preview link here?`;

  if (ask.length <= limit) return ask;

  const shorterAsk = `${greet} — built a quick ${offer.dmNoDemoHook} for ${shortBiz}. Mind if I share the link?`;
  if (shorterAsk.length <= limit) return shorterAsk;

  return `${greet} — built a quick preview for ${tinyBiz}. Mind if I share the link?`.slice(0, limit);
}

const GENERIC_ROLE_PREFIXES = new Set([
  "info",
  "sales",
  "contact",
  "admin",
  "support",
  "office",
  "hello",
  "help",
  "billing",
  "accounts",
  "accounting",
  "frontdesk",
  "reception",
  "service",
  "services",
  "team",
  "enquiries",
  "inquiries",
  "inquiry",
  "enquiry",
  "bookings",
  "booking",
  "appointments",
  "orders",
  "quotes",
  "estimates",
  "marketing",
  "mail",
  "general",
  "customerservice",
  "care",
  "hr",
  "jobs",
  "careers",
  "webmaster",
  "noreply",
  "no-reply",
]);

/**
 * Pure client- and server-safe classifier distinguishing direct personal/owner inboxes
 * (e.g. david@company.com, j.smith@company.com) from shared role inboxes (info@, sales@).
 */
export function classifyEmailInboxType(
  email?: string | null,
  contactName?: string | null
): "owner_direct" | "generic_role" | "none" {
  const clean = (email ?? "").trim().toLowerCase();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 0) return "none";
  const local = clean.slice(0, atIdx).replace(/\+.*$/, "");
  if (!local) return "none";
  if (GENERIC_ROLE_PREFIXES.has(local)) return "generic_role";

  const firstToken = (contactName ?? "")
    .replace(/^Dr\.\s+/i, "")
    .trim()
    .toLowerCase()
    .split(/\s+/)[0];
  if (firstToken && firstToken.length >= 2 && local.includes(firstToken)) {
    return "owner_direct";
  }

  if (/^[a-z]{1,18}[._-][a-z]{2,18}$/.test(local) || /^[a-z]{2,18}$/.test(local)) {
    return "owner_direct";
  }

  return "generic_role";
}
