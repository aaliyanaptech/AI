import { extractClientBrandDna } from "./brand-dna";
import { extractPersonNameFromHtml } from "./contact-name";
import type { EffectiveSettings } from "./settings";
import { classifyEmailInboxType } from "./deliverability";
import { isSafePublicHttpUrl } from "./security";
import { emitActivityLog } from "./realtime";
import {
  slugifyBusiness,
  type ClientBrandDna,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "./types";
import { analyzeHtmlPainPoints } from "./website-audit";

export interface DuplicateCheckHooks {
  checkPreCrawl?: (info: {
    businessName: string;
    city: string;
    existingWebsite?: string | null;
    extractedEmail?: string | null;
    phone?: string | null;
  }) => { isDuplicate: boolean; reason?: string };
  checkPostCrawl?: (candidate: ScrapedBusinessCandidate) => {
    isDuplicate: boolean;
    reason?: string;
  };
  onSkipped?: (businessName: string, reason: string) => void;
  requireEmail?: boolean;
  onNoEmailSkipped?: (businessName: string) => void;
}

export interface ScrapedBusinessCandidate {
  slug: string;
  businessName: string;
  category: string;
  city: string;
  address: string | null;
  phone: string | null;
  rating: number;
  reviewCount: number;
  reviewsSummary: ReviewSnippet[];
  existingWebsite: string | null;
  extractedEmail: string | null;
  emailSource: string | null;
  contactName: string | null;
  contactTitle?: string | null;
  linkedinUrl?: string | null;
  facebookUrl?: string | null;
  instagramUrl?: string | null;
  businessDescription: string | null;
  scrapedPageTitle: string | null;
  scrapedMetaDescription: string | null;
  websitePainPoints?: WebsitePainPointAudit | null;
  brandDna?: ClientBrandDna | null;
  websiteStatus: WebsiteStatus;
  sourceProvider: "serper" | "google_places" | "serpapi" | "openstreetmap" | "linkedin_serper";
}

export interface WebsiteEnrichment {
  extractedEmail: string | null;
  emailSource: string | null;
  contactName: string | null;
  facebookUrl: string | null;
  instagramUrl: string | null;
  scrapedPageTitle: string | null;
  scrapedMetaDescription: string | null;
  businessDescription: string | null;
  websitePainPoints: WebsitePainPointAudit | null;
  brandDna: ClientBrandDna | null;
}

export function extractSocialLinksFromHtml(html: string): {
  facebookUrl: string | null;
  instagramUrl: string | null;
} {
  let facebookUrl: string | null = null;
  let instagramUrl: string | null = null;

  const fbMatches = html.match(/https?:\/\/(?:www\.|m\.)?(?:facebook|fb)\.com\/[a-zA-Z0-9._\-/%?=&]+/gi) ?? [];
  for (const raw of fbMatches) {
    const clean = raw.replace(/['")>\].,;]+$/g, "");
    const lower = clean.toLowerCase();
    if (
      /\/(sharer|share\.php|dialog|plugins|tr\b|watch|events|hashtag|login|privacy|policies|help|ads|business\/help|pg\/?$)/i.test(
        lower
      )
    ) {
      continue;
    }
    if (/facebook\.com\/?$/i.test(lower)) continue;
    facebookUrl = clean.split("?")[0].slice(0, 240);
    break;
  }

  const igMatches = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._\-/]+/gi) ?? [];
  for (const raw of igMatches) {
    const clean = raw.replace(/['")>\].,;]+$/g, "");
    const lower = clean.toLowerCase();
    if (/\/(p|reel|reels|stories|explore|accounts|about|legal|developer|tv)\//i.test(lower)) {
      continue;
    }
    if (/instagram\.com\/?$/i.test(lower)) continue;
    instagramUrl = clean.split("?")[0].slice(0, 240);
    break;
  }

  return { facebookUrl, instagramUrl };
}

const IGNORED_EMAIL_PATTERNS = [
  /\.png$/i,
  /\.jpe?g$/i,
  /\.gif$/i,
  /\.svg$/i,
  /\.webp$/i,
  /\.css$/i,
  /\.js$/i,
  /@sentry\./i,
  /@wixpress\./i,
  /@example\./i,
  /@email\.com$/i,
  /@test\.com$/i,
  /@domain\./i,
  /@yoursite\./i,
  /@mysite\./i,
  /@company\.com$/i,
  /@wordpress\./i,
  /noreply@/i,
  /no-reply@/i,
];

function cleanEmailCandidates(rawEmails: string[]): string | null {
  const seen = new Set<string>();
  const ownerDirect: string[] = [];
  const rolePreferred: string[] = [];
  const secondary: string[] = [];

  for (const raw of rawEmails) {
    const email = raw.trim().toLowerCase().replace(/^mailto:/i, "").split("?")[0];
    if (!email || seen.has(email) || email.length > 90 || !email.includes("@")) continue;
    if (IGNORED_EMAIL_PATTERNS.some((rx) => rx.test(email))) continue;
    seen.add(email);

    // Prioritize direct decision-maker / owner emails (e.g. david@company.com) over generic info@/sales@!
    if (classifyEmailInboxType(email) === "owner_direct") {
      ownerDirect.push(email);
    } else if (/^(hello|info|contact|booking|appointments|sales|office|quotes|estimates|enquiries)@/.test(email)) {
      rolePreferred.push(email);
    } else {
      secondary.push(email);
    }
  }

  return ownerDirect[0] ?? rolePreferred[0] ?? secondary[0] ?? null;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmailsFromHtml(html: string): { email: string | null; source: string | null } {
  const mailtoMatches: string[] = [];
  const mailtoRegex = /href=["']mailto:([^"'\s?]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = mailtoRegex.exec(html)) !== null) {
    mailtoMatches.push(m[1]);
  }

  // Strip <script>/<style> before regex scanning so JS unicode escapes & third-party SaaS SDK emails don't pollute candidates
  const visibleHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const regexMatches = visibleHtml.match(emailRegex) ?? [];

  // Combine both pools so an owner_direct email in visible text is NEVER shadowed by a generic mailto:info@!
  const bestOverall = cleanEmailCandidates([...mailtoMatches, ...regexMatches]);
  if (bestOverall) {
    const wasMailto = mailtoMatches.some((raw) => raw.toLowerCase().includes(bestOverall));
    return { email: bestOverall, source: wasMailto ? "scraped_mailto" : "scraped_regex" };
  }

  return { email: null, source: null };
}

function extractMetadataFromHtml(html: string): {
  title: string | null;
  metaDescription: string | null;
  snippet: string | null;
} {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1]).slice(0, 180) : null;

  const metaDescMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["'][^>]*>/i) ??
    html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["'][^>]*>/i);
  const metaDescription = metaDescMatch
    ? decodeHtmlEntities(metaDescMatch[1]).slice(0, 320)
    : null;

  const stripped = decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  ).slice(0, 420);

  return {
    title,
    metaDescription,
    snippet: metaDescription || (stripped.length > 40 ? stripped : null),
  };
}

async function readSafeHtmlText(res: Response, maxChars: number): Promise<string | null> {
  const ctype = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ctype && !ctype.includes("text/") && !ctype.includes("xhtml") && !ctype.includes("xml")) {
    return null;
  }
  const reader = res.body?.getReader();
  if (!reader) {
    return (await res.text()).slice(0, maxChars);
  }
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let out = "";
  try {
    while (out.length < maxChars) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) out += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return out.slice(0, maxChars);
}

export async function enrichFromWebsiteUrl(
  websiteUrl: string,
  context?: { businessName?: string; rating?: number; reviewCount?: number }
): Promise<WebsiteEnrichment> {
  const normalizedUrl = websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`;
  const empty: WebsiteEnrichment = {
    extractedEmail: null,
    emailSource: null,
    contactName: null,
    facebookUrl: null,
    instagramUrl: null,
    scrapedPageTitle: null,
    scrapedMetaDescription: null,
    businessDescription: null,
    websitePainPoints: null,
    brandDna: null,
  };

  // SSRF Guard: only crawl public internet HTTP/HTTPS hosts (blocks localhost, private IPs, cloud IMDS)
  if (!isSafePublicHttpUrl(normalizedUrl)) {
    return empty;
  }

  try {
    const t0 = Date.now();
    const res = await fetch(normalizedUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; LeadForgeBot/1.0; +https://leadforge.agency)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(5500),
    });

    if (!res.ok) return empty;
    const finalUrl = res.url || normalizedUrl;
    if (!isSafePublicHttpUrl(finalUrl)) return empty;
    const loadTimeMs = Date.now() - t0;

    const html = await readSafeHtmlText(res, 250_000);
    if (!html) return empty;
    const meta = extractMetadataFromHtml(html);
    let { email, source } = extractEmailsFromHtml(html);
    let contactName = extractPersonNameFromHtml(html);
    const socials = extractSocialLinksFromHtml(html);
    let facebookUrl = socials.facebookUrl;
    let instagramUrl = socials.instagramUrl;
    const brandDna = extractClientBrandDna(html, finalUrl);
    const websitePainPoints = analyzeHtmlPainPoints({
      url: finalUrl,
      html,
      loadTimeMs,
      businessName: context?.businessName,
      rating: context?.rating,
      reviewCount: context?.reviewCount,
    });

    // Check secondary pages using post-redirect finalUrl for missing email and/or real owner name
    const subPaths = !email
      ? ["/contact", "/contact-us", "/about", "/about-us", "/team"]
      : !contactName
        ? ["/about", "/about-us", "/team"]
        : [];

    for (const subPath of subPaths) {
      if (email && contactName) break;
      try {
        const subUrl = new URL(subPath, finalUrl).toString();
        if (!isSafePublicHttpUrl(subUrl)) continue;
        const subRes = await fetch(subUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; LeadForgeBot/1.0)" },
          redirect: "follow",
          signal: AbortSignal.timeout(2800),
        });
        if (subRes.ok && isSafePublicHttpUrl(subRes.url || subUrl)) {
          const subHtml = await readSafeHtmlText(subRes, 150_000);
          if (!subHtml) continue;
          if (!email) {
            const found = extractEmailsFromHtml(subHtml);
            if (found.email) {
              email = found.email;
              source = "scraped_contact_page";
            }
          }
          if (!contactName) {
            contactName = extractPersonNameFromHtml(subHtml);
          }
          if (!facebookUrl || !instagramUrl) {
            const subSocials = extractSocialLinksFromHtml(subHtml);
            if (!facebookUrl && subSocials.facebookUrl) facebookUrl = subSocials.facebookUrl;
            if (!instagramUrl && subSocials.instagramUrl) instagramUrl = subSocials.instagramUrl;
          }
        }
      } catch {
        // Try next path
      }
    }

    return {
      extractedEmail: email,
      emailSource: source,
      contactName,
      facebookUrl,
      instagramUrl,
      scrapedPageTitle: meta.title,
      scrapedMetaDescription: meta.metaDescription,
      businessDescription: meta.snippet,
      websitePainPoints,
      brandDna,
    };
  } catch {
    return empty;
  }
}

async function scrapeViaGooglePlacesLegacy(
  category: string,
  city: string,
  count: number,
  apiKey: string,
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>,
  dedup?: DuplicateCheckHooks
): Promise<ScrapedBusinessCandidate[]> {
  const searchUrl = new URL("https://maps.googleapis.com/maps/api/place/textsearch/json");
  searchUrl.searchParams.set("query", `${category} in ${city}`);
  searchUrl.searchParams.set("key", apiKey);

  const searchRes = await fetch(searchUrl.toString(), { signal: AbortSignal.timeout(12000) });
  const searchData = (await searchRes.json()) as {
    status?: string;
    error_message?: string;
    results?: Array<{
      place_id?: string;
      name?: string;
      formatted_address?: string;
      rating?: number;
      user_ratings_total?: number;
    }>;
  };

  if (searchData.status !== "OK" && searchData.status !== "ZERO_RESULTS") {
    throw new Error(
      `Google Places Legacy API (${searchData.status}): ${searchData.error_message || "Invalid key or Places API not enabled"}`
    );
  }

  const items = searchData.results ?? [];
  const results: ScrapedBusinessCandidate[] = [];

  for (const item of items) {
    if (results.length >= count) break;
    if (!item.name) continue;
    const preNameCheck = dedup?.checkPreCrawl?.({ businessName: item.name, city });
    if (preNameCheck?.isDuplicate) {
      dedup?.onSkipped?.(item.name, preNameCheck.reason || "duplicate business");
      continue;
    }
    let existingWebsite: string | null = null;
    let phone: string | null = null;
    let reviewsSummary: ReviewSnippet[] = [];

    if (item.place_id) {
      try {
        const detailsUrl = new URL("https://maps.googleapis.com/maps/api/place/details/json");
        detailsUrl.searchParams.set("place_id", item.place_id);
        detailsUrl.searchParams.set(
          "fields",
          "formatted_phone_number,website,reviews"
        );
        detailsUrl.searchParams.set("key", apiKey);
        const detRes = await fetch(detailsUrl.toString(), { signal: AbortSignal.timeout(8000) });
        const detData = (await detRes.json()) as {
          result?: {
            website?: string;
            formatted_phone_number?: string;
            reviews?: Array<{ author_name?: string; rating?: number; text?: string }>;
          };
        };
        existingWebsite = detData.result?.website?.trim() || null;
        phone = detData.result?.formatted_phone_number?.trim() || null;
        reviewsSummary = (detData.result?.reviews ?? [])
          .slice(0, 3)
          .filter((r) => Boolean(r.text))
          .map((r) => ({
            author: r.author_name ?? "Google Reviewer",
            rating: r.rating ?? 5,
            text: (r.text ?? "").slice(0, 240),
          }));
      } catch {
        // Continue with search data
      }
    }

    const websiteStatus: WebsiteStatus = existingWebsite ? "NEEDS_REDESIGN" : "NO_WEBSITE";
    if (dedup?.requireEmail && !existingWebsite) {
      dedup.onNoEmailSkipped?.(item.name);
      continue;
    }
    const preSiteCheck = dedup?.checkPreCrawl?.({
      businessName: item.name,
      city,
      existingWebsite,
      phone,
    });
    if (preSiteCheck?.isDuplicate) {
      dedup?.onSkipped?.(item.name, preSiteCheck.reason || "duplicate website/phone");
      continue;
    }
    if (existingWebsite) {
      emitActivityLog({
        stage: 2,
        level: "info",
        message: `Crawling live site for ${item.name} (${existingWebsite})...`,
      });
    }
    const siteData = existingWebsite
      ? await enrichFromWebsiteUrl(existingWebsite, {
          businessName: item.name,
          rating: item.rating,
          reviewCount: item.user_ratings_total,
        })
      : null;

    if (dedup?.requireEmail && !siteData?.extractedEmail) {
      dedup.onNoEmailSkipped?.(item.name);
      continue;
    }

    const candidate: ScrapedBusinessCandidate = {
      slug: slugifyBusiness(item.name, city),
      businessName: item.name,
      category,
      city,
      address: item.formatted_address ?? null,
      phone,
      rating: typeof item.rating === "number" ? Number(item.rating.toFixed(1)) : 0,
      reviewCount: item.user_ratings_total ?? 0,
      reviewsSummary,
      existingWebsite,
      extractedEmail: siteData?.extractedEmail ?? null,
      emailSource: siteData?.emailSource ?? null,
      contactName: siteData?.contactName ?? null,
      facebookUrl: siteData?.facebookUrl ?? null,
      instagramUrl: siteData?.instagramUrl ?? null,
      businessDescription: siteData?.businessDescription ?? null,
      scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
      scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
      websitePainPoints: siteData?.websitePainPoints ?? null,
      brandDna: siteData?.brandDna ?? null,
      websiteStatus,
      sourceProvider: "google_places",
    };

    const postCheck = dedup?.checkPostCrawl?.(candidate);
    if (postCheck?.isDuplicate) {
      dedup?.onSkipped?.(item.name, postCheck.reason || "duplicate email");
      continue;
    }

    results.push(candidate);
    if (onCandidate) await onCandidate(candidate);
  }

  return results;
}

async function scrapeViaGooglePlaces(
  category: string,
  city: string,
  count: number,
  apiKey: string,
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>,
  dedup?: DuplicateCheckHooks
): Promise<ScrapedBusinessCandidate[]> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey.startsWith("AIza")) {
    throw new Error(
      'Your GOOGLE_PLACES_API_KEY does not look like a Google Cloud API key (Google keys always start with "AIza..."). Check /settings.'
    );
  }

  emitActivityLog({
    stage: 1,
    level: "info",
    message: `Querying Google Places API (New) live for "${category}" in ${city}...`,
  });

  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": trimmedKey,
      "X-Goog-FieldMask":
        "places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.rating,places.userRatingCount,places.websiteUri,places.reviews,places.editorialSummary",
    },
    body: JSON.stringify({
      textQuery: `${category} in ${city}`,
      maxResultCount: 20,
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const errText = await response.text();
    // If Places API (New) returns 401/403, try Legacy Places API automatically before failing
    if (response.status === 401 || response.status === 403) {
      emitActivityLog({
        stage: 1,
        level: "warning",
        message: `Places API (New) returned HTTP ${response.status}; trying Google Maps Legacy Places API...`,
      });
      try {
        return await scrapeViaGooglePlacesLegacy(
          category,
          city,
          count,
          trimmedKey,
          onCandidate,
          dedup
        );
      } catch (legacyErr) {
        const legacyMsg = legacyErr instanceof Error ? legacyErr.message : "";
        throw new Error(
          `Google Places API rejected your key (HTTP ${response.status}). Make sure "Places API (New)" and Billing are enabled on this Google Cloud project (or leave GOOGLE_PLACES_API_KEY blank in /settings to use free OpenStreetMap live search). Details: ${legacyMsg || errText.slice(0, 140)}`
        );
      }
    }
    throw new Error(`Google Places API error (HTTP ${response.status}): ${errText.slice(0, 220)}`);
  }

  interface GooglePlaceItem {
    displayName?: { text?: string };
    formattedAddress?: string;
    nationalPhoneNumber?: string;
    rating?: number;
    userRatingCount?: number;
    websiteUri?: string;
    editorialSummary?: { text?: string };
    reviews?: Array<{
      authorAttribution?: { displayName?: string };
      rating?: number;
      text?: { text?: string };
    }>;
  }

  const data = (await response.json()) as { places?: GooglePlaceItem[] };
  const places = data.places ?? [];
  const results: ScrapedBusinessCandidate[] = [];

  for (const p of places) {
    if (results.length >= count) break;
    const name = p.displayName?.text?.trim();
    if (!name) continue;

    const existingWebsite = p.websiteUri?.trim() || null;
    if (dedup?.requireEmail && !existingWebsite) {
      dedup.onNoEmailSkipped?.(name);
      continue;
    }
    const phone = p.nationalPhoneNumber ?? null;
    const preCheck = dedup?.checkPreCrawl?.({
      businessName: name,
      city,
      existingWebsite,
      phone,
    });
    if (preCheck?.isDuplicate) {
      dedup?.onSkipped?.(name, preCheck.reason || "duplicate business");
      continue;
    }

    const websiteStatus: WebsiteStatus = existingWebsite ? "NEEDS_REDESIGN" : "NO_WEBSITE";

    if (existingWebsite) {
      emitActivityLog({
        stage: 2,
        level: "info",
        message: `Crawling live site for ${name} (${existingWebsite})...`,
      });
    }

    const siteData = existingWebsite
      ? await enrichFromWebsiteUrl(existingWebsite, {
          businessName: name,
          rating: p.rating,
          reviewCount: p.userRatingCount,
        })
      : null;
    if (dedup?.requireEmail && !siteData?.extractedEmail) {
      dedup.onNoEmailSkipped?.(name);
      continue;
    }

    const reviewsSummary: ReviewSnippet[] = (p.reviews ?? [])
      .slice(0, 3)
      .filter((r) => Boolean(r.text?.text))
      .map((r) => ({
        author: r.authorAttribution?.displayName ?? "Google Reviewer",
        rating: r.rating ?? 5,
        text: (r.text?.text ?? "").slice(0, 240),
      }));

    const candidate: ScrapedBusinessCandidate = {
      slug: slugifyBusiness(name, city),
      businessName: name,
      category,
      city,
      address: p.formattedAddress ?? null,
      phone,
      rating: typeof p.rating === "number" ? Number(p.rating.toFixed(1)) : 0,
      reviewCount: p.userRatingCount ?? 0,
      reviewsSummary,
      existingWebsite,
      extractedEmail: siteData?.extractedEmail ?? null,
      emailSource: siteData?.emailSource ?? null,
      contactName: siteData?.contactName ?? null,
      facebookUrl: siteData?.facebookUrl ?? null,
      instagramUrl: siteData?.instagramUrl ?? null,
      businessDescription: siteData?.businessDescription ?? p.editorialSummary?.text ?? null,
      scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
      scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
      websitePainPoints: siteData?.websitePainPoints ?? null,
      brandDna: siteData?.brandDna ?? null,
      websiteStatus,
      sourceProvider: "google_places",
    };

    const postCheck = dedup?.checkPostCrawl?.(candidate);
    if (postCheck?.isDuplicate) {
      dedup?.onSkipped?.(name, postCheck.reason || "duplicate email");
      continue;
    }

    results.push(candidate);
    if (onCandidate) await onCandidate(candidate);
  }

  return results;
}

async function scrapeViaSerpApi(
  category: string,
  city: string,
  count: number,
  apiKey: string,
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>,
  dedup?: DuplicateCheckHooks
): Promise<ScrapedBusinessCandidate[]> {
  emitActivityLog({
    stage: 1,
    level: "info",
    message: `Querying SerpApi Google Maps live for "${category}" in ${city}...`,
  });

  const url = new URL("https://serpapi.com/search.json");
  url.searchParams.set("engine", "google_maps");
  url.searchParams.set("q", `${category} in ${city}`);
  url.searchParams.set("type", "search");
  url.searchParams.set("api_key", apiKey.trim());

  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`SerpApi error (HTTP ${response.status}): ${errText.slice(0, 220)}`);
  }

  interface SerpLocalResult {
    title?: string;
    address?: string;
    phone?: string;
    rating?: number;
    reviews?: number;
    website?: string;
    description?: string;
  }

  const data = (await response.json()) as {
    local_results?: SerpLocalResult[];
    error?: string;
  };
  if (data.error) {
    throw new Error(`SerpApi error: ${data.error}`);
  }

  const items = data.local_results ?? [];
  const results: ScrapedBusinessCandidate[] = [];

  for (const item of items) {
    if (results.length >= count) break;
    const name = item.title?.trim();
    if (!name) continue;

    const existingWebsite = item.website?.trim() || null;
    if (dedup?.requireEmail && !existingWebsite) {
      dedup.onNoEmailSkipped?.(name);
      continue;
    }
    const preCheck = dedup?.checkPreCrawl?.({
      businessName: name,
      city,
      existingWebsite,
      phone: item.phone ?? null,
    });
    if (preCheck?.isDuplicate) {
      dedup?.onSkipped?.(name, preCheck.reason || "duplicate business");
      continue;
    }

    const websiteStatus: WebsiteStatus = existingWebsite ? "NEEDS_REDESIGN" : "NO_WEBSITE";

    if (existingWebsite) {
      emitActivityLog({
        stage: 2,
        level: "info",
        message: `Crawling live site for ${name} (${existingWebsite})...`,
      });
    }

    const siteData = existingWebsite
      ? await enrichFromWebsiteUrl(existingWebsite, {
          businessName: name,
          rating: item.rating,
          reviewCount: item.reviews,
        })
      : null;
    if (dedup?.requireEmail && !siteData?.extractedEmail) {
      dedup.onNoEmailSkipped?.(name);
      continue;
    }

    const candidate: ScrapedBusinessCandidate = {
      slug: slugifyBusiness(name, city),
      businessName: name,
      category,
      city,
      address: item.address ?? null,
      phone: item.phone ?? null,
      rating: typeof item.rating === "number" ? Number(item.rating.toFixed(1)) : 0,
      reviewCount: item.reviews ?? 0,
      reviewsSummary: [],
      existingWebsite,
      extractedEmail: siteData?.extractedEmail ?? null,
      emailSource: siteData?.emailSource ?? null,
      contactName: siteData?.contactName ?? null,
      facebookUrl: siteData?.facebookUrl ?? null,
      instagramUrl: siteData?.instagramUrl ?? null,
      businessDescription: siteData?.businessDescription ?? item.description ?? null,
      scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
      scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
      websitePainPoints: siteData?.websitePainPoints ?? null,
      brandDna: siteData?.brandDna ?? null,
      websiteStatus,
      sourceProvider: "serpapi",
    };

    const postCheck = dedup?.checkPostCrawl?.(candidate);
    if (postCheck?.isDuplicate) {
      dedup?.onSkipped?.(name, postCheck.reason || "duplicate email");
      continue;
    }

    results.push(candidate);
    if (onCandidate) await onCandidate(candidate);
  }

  return results;
}

function buildOverpassQueryFragments(category: string): string[] {
  const lower = category.toLowerCase();
  const fragments: string[] = [];

  if (/dent|orthodont/.test(lower)) fragments.push('["amenity"~"dentist|clinic"]');
  else if (/clinic|medic|doctor|hospital|urgent|chiro|dermat|therap|fertility|hearing/.test(lower))
    fragments.push('["amenity"~"clinic|doctors|hospital"]', '["healthcare"]');
  else if (/optometr|eye|vision/.test(lower)) fragments.push('["shop"~"optician"]');
  else if (/vet|animal/.test(lower)) fragments.push('["amenity"~"veterinary"]');
  else if (/coffee|cafe/.test(lower)) fragments.push('["amenity"~"cafe"]');
  else if (/bak/.test(lower)) fragments.push('["shop"~"bakery|pastry"]');
  else if (/restaur|food|pizza|bistro|sushi|cater/.test(lower))
    fragments.push('["amenity"~"restaurant|fast_food|cafe"]');
  else if (/law|attorney|legal/.test(lower)) fragments.push('["office"~"lawyer|notary"]');
  else if (/real estate|property|realt|mortgage/.test(lower))
    fragments.push('["office"~"estate_agent|property_management"]');
  else if (/cpa|account|financ|tax|insur/.test(lower))
    fragments.push('["office"~"accountant|financial|tax_advisor|insurance"]');
  else if (/gym|fit|pilates|yoga|crossfit|martial/.test(lower))
    fragments.push('["leisure"~"fitness_centre|sports_centre"]');
  else if (/spa|salon|beauty|barber|nail|massage/.test(lower))
    fragments.push('["shop"~"beauty|hairdresser|massage|cosmetics"]');
  else if (/pet/.test(lower)) fragments.push('["shop"~"pet|pet_grooming"]');
  else if (/auto|car|detail|mechanic|tire|tow/.test(lower))
    fragments.push('["shop"~"car_repair|car|tyres"]');
  else if (/embroider|sew|tailor|alteration|apparel|screen\s*print|monogram/.test(lower))
    fragments.push(
      '["shop"~"tailor|sewing|fabric|clothes|craft|copyshop"]',
      '["craft"~"tailor|embroiderer|dressmaker|printmaker|signmaker"]'
    );
  else if (/print|sign/.test(lower))
    fragments.push('["shop"~"copyshop|stationery"]', '["craft"~"signmaker|printer"]');
  else if (/florist|flower/.test(lower)) fragments.push('["shop"~"florist"]');
  else if (/hotel|motel|inn/.test(lower)) fragments.push('["tourism"~"hotel|motel"]');
  else if (/photo|wedding|event/.test(lower))
    fragments.push('["craft"~"photographer"]', '["shop"~"photo"]');
  else if (/architect|interior|market|it |tech|agency/.test(lower))
    fragments.push('["office"~"architect|company|it|advertising_agency|consulting"]');
  else if (
    /roof|hvac|plumb|electr|solar|construct|remodel|landscap|tree|pest|pool|paint|floor|garage|window|door|clean|mov|junk|fenc/.test(
      lower
    )
  ) {
    fragments.push(
      '["craft"~"roofer|hvac|plumber|electrician|carpenter|gardener|builder|painter|floorer|window_construction|cleaning"]',
      '["shop"~"hardware|doityourself|flooring|paint|swimming_pool|trade"]'
    );
  }

  // Always include case-insensitive keyword name match so custom niches like "Embroidery" match by name too
  const stopWords = new Set(["and", "the", "for", "with", "shop", "store", "company", "services", "service", "clinic", "studio", "agency", "contractor"]);
  const keywords = category
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w.toLowerCase()));
  const primaryKw = keywords[0] || category.replace(/[^a-zA-Z0-9]/g, "").slice(0, 18);
  if (primaryKw && primaryKw.length >= 3) {
    fragments.push(`["name"~"${primaryKw}",i]`);
  }

  return Array.from(new Set(fragments));
}

async function queryOverpassPois(
  category: string,
  city: string,
  limit: number
): Promise<Array<{ name: string; address: string | null; tags: Record<string, string | undefined> }>> {
  // 1. Geocode city bounding box
  const geoUrl = new URL("https://nominatim.openstreetmap.org/search");
  geoUrl.searchParams.set("q", city);
  geoUrl.searchParams.set("format", "jsonv2");
  geoUrl.searchParams.set("limit", "1");

  const geoRes = await fetch(geoUrl.toString(), {
    headers: { "User-Agent": "LeadForgeAI/1.0 (Live Business Discovery)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!geoRes.ok) return [];
  const geoItems = (await geoRes.json()) as Array<{ boundingbox?: [string, string, string, string] }>;
  const bbox = geoItems[0]?.boundingbox;
  if (!bbox) return [];

  // Expand bounding box slightly (~14km metro radius) so border cities like Kansas City, KS capture the full metro area
  const pad = 0.14;
  const south = Number(bbox[0]) - pad;
  const north = Number(bbox[1]) + pad;
  const west = Number(bbox[2]) - pad;
  const east = Number(bbox[3]) + pad;

  const fragments = buildOverpassQueryFragments(category);
  const unionClauses = fragments
    .map(
      (f) =>
        `node${f}["name"](${south},${west},${north},${east});way${f}["name"](${south},${west},${north},${east});`
    )
    .join("");
  const query = `[out:json][timeout:18];(${unionClauses});out tags center ${Math.min(limit * 2, 120)};`;

  const mirrors = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
  ];

  let ovData: { elements?: Array<{ tags?: Record<string, string | undefined> }> } | null = null;
  for (const mirror of mirrors) {
    try {
      const ovRes = await fetch(mirror, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "LeadForgeAI/1.0 (Live Business Discovery)",
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(18000),
      });
      if (ovRes.ok) {
        ovData = (await ovRes.json()) as {
          elements?: Array<{ tags?: Record<string, string | undefined> }>;
        };
        if ((ovData.elements ?? []).length > 0) break;
      }
    } catch {
      // Try next Overpass mirror
    }
  }
  if (!ovData) return [];

  const out: Array<{ name: string; address: string | null; tags: Record<string, string | undefined> }> = [];
  for (const el of ovData.elements ?? []) {
    const tags = el.tags ?? {};
    const name = tags.name?.trim();
    if (!name) continue;
    const addrParts = [
      tags["addr:housenumber"],
      tags["addr:street"],
      tags["addr:city"] || city,
    ].filter(Boolean);
    out.push({
      name,
      address: addrParts.length > 0 ? addrParts.join(" ") : city,
      tags,
    });
    if (out.length >= limit) break;
  }
  return out;
}

function buildOsmSearchTerms(category: string): string[] {
  const lower = category.toLowerCase();
  const terms = [category.trim()];
  if (/dent|orthodont/.test(lower)) terms.push("dentist", "dental");
  else if (/chiro/.test(lower)) terms.push("chiropractor", "chiropractic");
  else if (/dermat/.test(lower)) terms.push("dermatologist", "dermatology");
  else if (/optometr/.test(lower)) terms.push("optometrist", "eye care");
  else if (/vet/.test(lower)) terms.push("veterinarian", "animal hospital");
  else if (/physical therapy/.test(lower)) terms.push("physical therapy", "physiotherapy");
  else if (/coffee|cafe/.test(lower)) terms.push("coffee", "cafe");
  else if (/roof/.test(lower)) terms.push("roofing", "roofer");
  else if (/hvac|heating/.test(lower)) terms.push("hvac", "air conditioning", "heating");
  else if (/plumb/.test(lower)) terms.push("plumber", "plumbing");
  else if (/electr/.test(lower)) terms.push("electrician", "electrical");
  else if (/solar/.test(lower)) terms.push("solar", "solar energy");
  else if (/embroider|monogram/.test(lower))
    terms.push("embroidery", "screen printing", "tailor", "sewing", "custom apparel");
  else if (/print|sign/.test(lower)) terms.push("printing", "sign shop", "copy shop");
  else if (/med spa|spa|massage/.test(lower)) terms.push("spa", "medspa", "beauty");
  else if (/salon|barber/.test(lower)) terms.push("hair salon", "barber", "beauty salon");
  else if (/law|attorney|lawyer/.test(lower)) terms.push("law firm", "attorney", "lawyer");
  else if (/auto|detail|tire/.test(lower)) terms.push("auto repair", "car wash", "auto detailing");
  else if (/fit|gym|pilates|yoga|crossfit/.test(lower)) terms.push("gym", "fitness", "yoga");
  else if (/bak/.test(lower)) terms.push("bakery");
  else if (/restaurant|dining/.test(lower)) terms.push("restaurant");
  else if (/real estate|property/.test(lower)) terms.push("real estate", "realtor");
  else if (/cpa|account|financial/.test(lower)) terms.push("accountant", "accounting");
  else if (/insurance/.test(lower)) terms.push("insurance");
  else if (/landscape|tree/.test(lower)) terms.push("landscaping", "lawn care");
  else if (/clean/.test(lower)) terms.push("cleaning service");
  else if (/florist/.test(lower)) terms.push("florist", "flowers");
  else if (/remodel|construct|contractor/.test(lower)) terms.push("remodeling", "construction");
  else if (/pest/.test(lower)) terms.push("pest control");
  else if (/pool/.test(lower)) terms.push("pool service", "swimming pool");
  else if (/paint/.test(lower)) terms.push("painting contractor", "painter");
  else if (/floor/.test(lower)) terms.push("flooring");
  else if (/mov/.test(lower)) terms.push("moving company", "movers");
  return Array.from(new Set(terms));
}

async function scrapeViaOpenStreetMap(
  category: string,
  city: string,
  count: number,
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>,
  dedup?: DuplicateCheckHooks
): Promise<ScrapedBusinessCandidate[]> {
  emitActivityLog({
    stage: 1,
    level: "info",
    message: `Querying OpenStreetMap live directory for "${category}" in ${city}...`,
  });

  // Fetch a deeper pool so skipping duplicates and email-less businesses still yields fresh leads
  const poolTarget = dedup?.requireEmail
    ? Math.min(Math.max(count * 8, 80), 160)
    : Math.min(Math.max(count * 5, 50), 120);

  const combined: Array<{
    name: string;
    address: string | null;
    tags: Record<string, string | undefined>;
  }> = [];
  const seenNames = new Set<string>();

  // 1. Direct Nominatim search across category & synonym terms
  const searchTerms = buildOsmSearchTerms(category);
  for (const term of searchTerms) {
    if (combined.length >= poolTarget) break;
    try {
      const url = new URL("https://nominatim.openstreetmap.org/search");
      url.searchParams.set("q", `${term} ${city}`);
      url.searchParams.set("format", "jsonv2");
      url.searchParams.set("addressdetails", "1");
      url.searchParams.set("extratags", "1");
      url.searchParams.set("limit", "40");

      const response = await fetch(url.toString(), {
        headers: {
          "User-Agent": "LeadForgeAI/1.0 (Live Business Discovery; contact@leadforge.agency)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(12000),
      });

      if (response.ok) {
        const rawItems = (await response.json()) as Array<{
          name?: string;
          display_name?: string;
          extratags?: Record<string, string | undefined>;
        }>;
        for (const item of rawItems) {
          const bizName = (item.name || item.display_name?.split(",")[0] || "").trim();
          if (!bizName || bizName.toLowerCase() === city.split(",")[0].trim().toLowerCase()) continue;
          const key = bizName.toLowerCase();
          if (seenNames.has(key)) continue;
          seenNames.add(key);
          combined.push({
            name: bizName,
            address: item.display_name ?? null,
            tags: item.extratags ?? {},
          });
          if (combined.length >= poolTarget) break;
        }
      }
    } catch {
      // Try next term / Overpass
    }
  }

  // 2. Always query Overpass live POI database if pool is smaller than poolTarget
  if (combined.length < poolTarget) {
    try {
      const extra = await queryOverpassPois(category, city, poolTarget - combined.length + 10);
      for (const item of extra) {
        const key = item.name.toLowerCase();
        if (seenNames.has(key)) continue;
        seenNames.add(key);
        combined.push(item);
        if (combined.length >= poolTarget) break;
      }
    } catch {
      // Non-fatal
    }
  }

  // When email-only mode is on, inspect listings with direct email or website first for speed
  const orderedPool = dedup?.requireEmail
    ? [...combined].sort((a, b) => {
        const score = (t: Record<string, string | undefined>) =>
          (t.email || t["contact:email"] ? 2 : 0) +
          (t.website || t["contact:website"] || t.url ? 1 : 0);
        return score(b.tags) - score(a.tags);
      })
    : combined;

  const results: ScrapedBusinessCandidate[] = [];

  for (const item of orderedPool) {
    if (results.length >= count) break;
    const tags = item.tags;
    const rawSite = (tags.website || tags["contact:website"] || tags.url || "").trim();
    const existingWebsite = rawSite
      ? rawSite.startsWith("http")
        ? rawSite
        : `https://${rawSite}`
      : null;
    const websiteStatus: WebsiteStatus = existingWebsite ? "NEEDS_REDESIGN" : "NO_WEBSITE";
    const phone = (tags.phone || tags["contact:phone"] || "").trim() || null;
    const tagEmail = cleanEmailCandidates(
      [tags.email, tags["contact:email"]].filter((v): v is string => Boolean(v))
    );

    if (dedup?.requireEmail && !tagEmail && !existingWebsite) {
      dedup.onNoEmailSkipped?.(item.name);
      continue;
    }

    const preCheck = dedup?.checkPreCrawl?.({
      businessName: item.name,
      city,
      existingWebsite,
      extractedEmail: tagEmail,
      phone,
    });
    if (preCheck?.isDuplicate) {
      dedup?.onSkipped?.(item.name, preCheck.reason || "already in pipeline");
      continue;
    }

    if (existingWebsite) {
      emitActivityLog({
        stage: 2,
        level: "info",
        message: `Crawling live website for ${item.name} (${existingWebsite})...`,
      });
    }

    const siteData = existingWebsite
      ? await enrichFromWebsiteUrl(existingWebsite, { businessName: item.name })
      : null;
    const extractedEmail = siteData?.extractedEmail ?? tagEmail ?? null;
    const emailSource = siteData?.extractedEmail
      ? siteData.emailSource
      : tagEmail
        ? "osm_directory"
        : null;

    if (dedup?.requireEmail && !extractedEmail) {
      dedup.onNoEmailSkipped?.(item.name);
      continue;
    }

    const candidate: ScrapedBusinessCandidate = {
      slug: slugifyBusiness(item.name, city),
      businessName: item.name,
      category,
      city,
      address: item.address,
      phone,
      rating: 0,
      reviewCount: 0,
      reviewsSummary: [],
      existingWebsite,
      extractedEmail,
      emailSource,
      contactName: siteData?.contactName ?? null,
      facebookUrl: siteData?.facebookUrl ?? null,
      instagramUrl: siteData?.instagramUrl ?? null,
      businessDescription: siteData?.businessDescription ?? tags.description ?? null,
      scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
      scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
      websitePainPoints: siteData?.websitePainPoints ?? null,
      brandDna: siteData?.brandDna ?? null,
      websiteStatus,
      sourceProvider: "openstreetmap",
    };

    const postCheck = dedup?.checkPostCrawl?.(candidate);
    if (postCheck?.isDuplicate) {
      dedup?.onSkipped?.(item.name, postCheck.reason || "duplicate email");
      continue;
    }

    results.push(candidate);
    if (onCandidate) await onCandidate(candidate);
  }

  return results;
}

async function scrapeViaSerper(
  category: string,
  city: string,
  count: number,
  apiKey: string,
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>,
  dedup?: DuplicateCheckHooks,
  countryGl = "us"
): Promise<ScrapedBusinessCandidate[]> {
  const trimmedKey = apiKey.trim();
  emitActivityLog({
    stage: 1,
    level: "info",
    message: `Querying Serper.dev Google Maps live (${countryGl.toUpperCase()}) for "${category}" in ${city}...`,
  });

  interface SerperPlaceItem {
    title?: string;
    address?: string;
    phoneNumber?: string;
    rating?: number;
    ratingCount?: number;
    category?: string;
    website?: string;
    description?: string;
  }

  const results: ScrapedBusinessCandidate[] = [];
  const seenTitles = new Set<string>();
  const maxPages = dedup?.requireEmail ? 4 : 2;

  for (let page = 1; page <= maxPages; page++) {
    if (results.length >= count) break;

    const response = await fetch("https://google.serper.dev/places", {
      method: "POST",
      headers: {
        "X-API-KEY": trimmedKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        q: `${category} in ${city}`,
        gl: countryGl,
        hl: "en",
        page,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text();
      if (page === 1) {
        throw new Error(
          `Serper.dev Places API error (HTTP ${response.status}): ${errText.slice(0, 200)}`
        );
      }
      break;
    }

    const data = (await response.json()) as { places?: SerperPlaceItem[]; message?: string };
    const places = data.places ?? [];
    if (places.length === 0) break;

    for (const p of places) {
      if (results.length >= count) break;
      const name = p.title?.trim();
      if (!name) continue;
      const titleKey = name.toLowerCase();
      if (seenTitles.has(titleKey)) continue;
      seenTitles.add(titleKey);

      const rawSite = p.website?.trim() || "";
      const existingWebsite = rawSite
        ? rawSite.startsWith("http")
          ? rawSite
          : `https://${rawSite}`
        : null;
      const phone = p.phoneNumber?.trim() || null;

      if (dedup?.requireEmail && !existingWebsite) {
        dedup.onNoEmailSkipped?.(name);
        continue;
      }

      const preCheck = dedup?.checkPreCrawl?.({
        businessName: name,
        city,
        existingWebsite,
        phone,
      });
      if (preCheck?.isDuplicate) {
        dedup?.onSkipped?.(name, preCheck.reason || "duplicate business");
        continue;
      }

      const websiteStatus: WebsiteStatus = existingWebsite ? "NEEDS_REDESIGN" : "NO_WEBSITE";

      if (existingWebsite) {
        emitActivityLog({
          stage: 2,
          level: "info",
          message: `Crawling live site for ${name} (${existingWebsite})...`,
        });
      }

      const siteData = existingWebsite
        ? await enrichFromWebsiteUrl(existingWebsite, {
            businessName: name,
            rating: p.rating,
            reviewCount: p.ratingCount,
          })
        : null;
      if (dedup?.requireEmail && !siteData?.extractedEmail) {
        dedup.onNoEmailSkipped?.(name);
        continue;
      }

      const candidate: ScrapedBusinessCandidate = {
        slug: slugifyBusiness(name, city),
        businessName: name,
        category,
        city,
        address: p.address ?? null,
        phone,
        rating: typeof p.rating === "number" ? Number(p.rating.toFixed(1)) : 0,
        reviewCount: p.ratingCount ?? 0,
        reviewsSummary: [],
        existingWebsite,
        extractedEmail: siteData?.extractedEmail ?? null,
        emailSource: siteData?.emailSource ?? null,
        contactName: siteData?.contactName ?? null,
      facebookUrl: siteData?.facebookUrl ?? null,
      instagramUrl: siteData?.instagramUrl ?? null,
        businessDescription: siteData?.businessDescription ?? p.description ?? p.category ?? null,
        scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
        scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
        websitePainPoints: siteData?.websitePainPoints ?? null,
      brandDna: siteData?.brandDna ?? null,
        websiteStatus,
        sourceProvider: "serper",
      };

      const postCheck = dedup?.checkPostCrawl?.(candidate);
      if (postCheck?.isDuplicate) {
        dedup?.onSkipped?.(name, postCheck.reason || "duplicate email");
        continue;
      }

      results.push(candidate);
      if (onCandidate) await onCandidate(candidate);
    }
  }

  return results;
}

export async function scrapeLeadsRealtime(params: {
  category: string;
  city: string;
  count: number;
  countryCode?: string;
  settings: EffectiveSettings;
  onCandidate?: (candidate: ScrapedBusinessCandidate) => Promise<void>;
  dedup?: DuplicateCheckHooks;
}): Promise<{
  candidates: ScrapedBusinessCandidate[];
  provider: "serper" | "google_places" | "serpapi" | "openstreetmap";
  warning?: string;
}> {
  const { category, city, count, countryCode = "us", settings, onCandidate, dedup } = params;
  const serperGl = countryCode === "uk" ? "gb" : countryCode.toLowerCase() || "us";
  let warning: string | undefined;

  if (settings.serperApiKey) {
    try {
      const candidates = await scrapeViaSerper(
        category,
        city,
        count,
        settings.serperApiKey,
        onCandidate,
        dedup,
        serperGl
      );
      return { candidates, provider: "serper" };
    } catch (err) {
      warning = err instanceof Error ? err.message : "Serper.dev API failed";
      emitActivityLog({
        stage: 1,
        level: "warning",
        message: `${warning} — switching automatically to next live directory...`,
      });
    }
  }

  if (settings.googlePlacesApiKey) {
    try {
      const candidates = await scrapeViaGooglePlaces(
        category,
        city,
        count,
        settings.googlePlacesApiKey,
        onCandidate,
        dedup
      );
      return { candidates, provider: "google_places", warning };
    } catch (err) {
      const gErr = err instanceof Error ? err.message : "Google Places API failed";
      warning = warning ? `${warning} | ${gErr}` : gErr;
      emitActivityLog({
        stage: 1,
        level: "warning",
        message: `${gErr} — switching automatically to next live real-time directory...`,
      });
    }
  }

  if (settings.serpApiKey) {
    try {
      const candidates = await scrapeViaSerpApi(
        category,
        city,
        count,
        settings.serpApiKey,
        onCandidate,
        dedup
      );
      return { candidates, provider: "serpapi", warning };
    } catch (err) {
      const serpErr = err instanceof Error ? err.message : "SerpApi failed";
      warning = warning ? `${warning} | ${serpErr}` : serpErr;
      emitActivityLog({
        stage: 1,
        level: "warning",
        message: `${serpErr} — switching automatically to OpenStreetMap live directory...`,
      });
    }
  }

  const candidates = await scrapeViaOpenStreetMap(category, city, count, onCandidate, dedup);
  return { candidates, provider: "openstreetmap", warning };
}
