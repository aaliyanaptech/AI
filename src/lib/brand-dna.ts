import { isSafePublicHttpUrl } from "./security";
import type { ClientBrandDna } from "./types";

function decodeEntities(raw: string): string {
  return raw
    .replace(/&amp;/gi, "&")
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&ndash;|&mdash;/gi, "—")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeHex(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-f]{3}$/.test(clean)) {
    return `#${clean[1]}${clean[1]}${clean[2]}${clean[2]}${clean[3]}${clean[3]}`;
  }
  return null;
}

function isNeutralOrGrayHex(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  // Skip pure white, pure black, and dull grays (saturation delta < 22)
  if (max < 28 || min > 232) return true;
  if (max - min < 22) return true;
  return false;
}

function resolveSafeUrl(raw: string | null | undefined, baseUrl: string): string | null {
  const s = (raw ?? "").trim();
  if (!s || s.startsWith("data:") || s.startsWith("javascript:")) return null;
  try {
    const abs = new URL(s, baseUrl).toString();
    if (!isSafePublicHttpUrl(abs)) return null;
    if (/\.(?:svg|png|jpe?g|webp|ico)(?:\?.*)?$/i.test(abs) || /logo|brand|icon|avatar/i.test(abs)) {
      return abs.slice(0, 320);
    }
    return abs.slice(0, 320);
  } catch {
    return null;
  }
}

const JUNK_HEADING_RX =
  /^(?:home|about|about us|contact|contact us|menu|navigation|search|login|sign in|register|cart|checkout|privacy|privacy policy|terms|cookie|copyright|follow us|subscribe|newsletter|read more|learn more|get started|get a quote|book now|call now|our services|services|testimonials|reviews|faq|faqs|blog|news|gallery|portfolio|welcome|404|error|skip to content|hours|location|locations|why choose us)$/i;

/**
 * Extracts real Client Brand DNA (logo URL, real accent hex colors, actual services list,
 * tagline, and business hours hint) directly from a prospect's live website HTML so
 * redesigned demos look unmistakably crafted for THAT exact company.
 */
export function extractClientBrandDna(html: string, baseUrl: string): ClientBrandDna {
  const src = html || "";

  // 1. Logo URL (prefer explicit logo <img>, then apple-touch-icon, then og:image)
  let logoUrl: string | null = null;
  const imgTags = src.match(/<img\b[^>]{10,450}>/gi) ?? [];
  for (const tag of imgTags) {
    if (!/logo|brand/i.test(tag)) continue;
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    const resolved = resolveSafeUrl(srcMatch?.[1], baseUrl);
    if (resolved && !/pixel|spacer|tracking|facebook|google|analytics/i.test(resolved)) {
      logoUrl = resolved;
      break;
    }
  }
  if (!logoUrl) {
    const touchIcon =
      src.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]+href=["']([^"']+)["']/i) ??
      src.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*apple-touch-icon[^"']*["']/i);
    if (touchIcon?.[1]) {
      logoUrl = resolveSafeUrl(touchIcon[1], baseUrl);
    }
  }

  // 2. Real Brand Accent Hex Colors (meta theme-color + CSS primary/accent/brand vars + styled buttons)
  const colorScores = new Map<string, number>();
  const addColor = (raw: string | undefined, weight: number) => {
    if (!raw) return;
    const hex = normalizeHex(raw);
    if (!hex || isNeutralOrGrayHex(hex)) return;
    colorScores.set(hex, (colorScores.get(hex) ?? 0) + weight);
  };

  const themeMeta =
    src.match(/<meta[^>]+name=["']theme-color["'][^>]+content=["']([^"']+)["']/i) ??
    src.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']theme-color["']/i);
  if (themeMeta?.[1]) addColor(themeMeta[1], 10);

  const cssVarRegex = /--(?:[a-z0-9_-]*(?:primary|brand|accent|theme|cta|main)[a-z0-9_-]*)\s*:\s*(#[0-9a-f]{3,6})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = cssVarRegex.exec(src)) !== null) {
    addColor(m[1], 6);
  }

  const inlineHexRegex = /(?:background-color|background|color|border-color)\s*:\s*(#[0-9a-f]{3,6})\b/gi;
  let inlineHits = 0;
  while ((m = inlineHexRegex.exec(src)) !== null && inlineHits < 60) {
    inlineHits++;
    addColor(m[1], 1);
  }

  const brandColors = Array.from(colorScores.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex)
    .slice(0, 3);

  // 3. Real Services / Offerings from <h2>, <h3>, and clean service links
  const serviceSet = new Set<string>();
  const headingRx = /<h[23]\b[^>]*>([\s\S]*?)<\/h[23]>/gi;
  while ((m = headingRx.exec(src)) !== null && serviceSet.size < 14) {
    const clean = decodeEntities(m[1].replace(/<[^>]+>/g, " "));
    if (
      clean.length >= 4 &&
      clean.length <= 54 &&
      clean.split(/\s+/).length <= 7 &&
      !JUNK_HEADING_RX.test(clean) &&
      !/^\d+[\s%+]*$/.test(clean) &&
      !/@|https?:\/\/|^\(/i.test(clean)
    ) {
      serviceSet.add(clean);
    }
  }
  const detectedServices = Array.from(serviceSet).slice(0, 6);

  // 4. Tagline from primary <h1>
  let tagline: string | null = null;
  const h1Match = src.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1Match?.[1]) {
    const cleanH1 = decodeEntities(h1Match[1].replace(/<[^>]+>/g, " "));
    if (cleanH1.length >= 8 && cleanH1.length <= 120 && !JUNK_HEADING_RX.test(cleanH1)) {
      tagline = cleanH1;
    }
  }

  // 5. Business hours hint
  const visibleText = decodeEntities(
    src
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  );
  let hoursHint: string | null = null;
  const hoursMatch = visibleText.match(
    /(?:24\/7\s+(?:emergency|service|support|dispatch)|(?:Mon(?:day)?\s*[-–to]+\s*(?:Fri|Sat|Sun)(?:day)?[^.|;\n]{3,36}(?:am|pm)))/i
  );
  if (hoursMatch?.[0]) {
    hoursHint = hoursMatch[0].trim().slice(0, 80);
  }

  return {
    logoUrl,
    brandColors,
    detectedServices,
    tagline,
    hoursHint,
  };
}

/**
 * Formats extracted Client Brand DNA into actionable design instructions for the AI builder.
 */
export function buildBrandDnaPromptBlock(
  dna: ClientBrandDna | null | undefined,
  businessName: string
): string {
  if (!dna) return "None extracted (create a bespoke niche palette & services list).";
  const parts: string[] = [];
  if (dna.brandColors.length > 0) {
    parts.push(
      `Authentic Brand Accent Color(s) cloned from ${businessName}'s current site: ${dna.brandColors.join(", ")} (harmonize highlights/badges/buttons with their real brand color ${dna.brandColors[0]}!).`
    );
  }
  if (dna.detectedServices.length > 0) {
    parts.push(
      `Real Services/Offerings scraped from ${businessName}'s live website (PRIORITIZE these real offerings in the Services section & Quote Estimator): ${dna.detectedServices.join(" | ")}`
    );
  }
  if (dna.tagline) {
    parts.push(`Current Site Headline/Tagline: "${dna.tagline}" (upgrade this into a sharper, higher-converting headline).`);
  }
  if (dna.hoursHint) {
    parts.push(`Detected Operating Hours / Availability: ${dna.hoursHint}`);
  }
  if (parts.length === 0) {
    return "No specific brand tokens detected on old site.";
  }
  return parts.join("\n  ");
}
