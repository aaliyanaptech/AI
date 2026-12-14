import type { DemoQaReport } from "./types";

const PLACEHOLDER_PATTERNS: Array<{ rx: RegExp; label: string }> = [
  { rx: /\blorem ipsum\b/i, label: "Lorem ipsum placeholder text" },
  { rx: /\bdolor sit amet\b/i, label: "Latin placeholder copy" },
  { rx: /\{\{[^}]{2,32}\}\}/, label: "Unresolved template token {{...}}" },
  { rx: /\[insert\s+[^\]]{2,40}\]/i, label: "Unfilled [insert ...] bracket" },
  { rx: /example\.com\/placeholder/i, label: "Placeholder example.com URL" },
];

/**
 * Deterministic automated structural & visual QA engine that audits every AI-generated demo
 * before it is emailed to a prospect (checks responsive viewport, business branding, contact CTA,
 * balanced tags, broken external images, placeholder copy, and overall DOM completeness).
 */
export function runDemoHtmlQa(params: {
  html: string;
  businessName: string;
}): DemoQaReport {
  const html = params.html ?? "";
  const lower = html.toLowerCase();
  const warnings: string[] = [];

  // 1. Valid HTML document shell
  const hasDoctypeAndHtml =
    /<!doctype\s+html/i.test(html) && /<html[\s>]/i.test(html) && /<\/body>/i.test(html);
  if (!hasDoctypeAndHtml) warnings.push("Missing HTML5 DOCTYPE or closing </body> tag.");

  // 2. Mobile responsive viewport meta
  const hasViewportMeta = /<meta[^>]+name=["']viewport["'][^>]*width=device-width/i.test(html);
  if (!hasViewportMeta) warnings.push("Missing mobile responsive viewport meta tag.");

  // 3. Interactive Lead Capture Form / CTA
  const hasContactForm = /<form[\s>]/i.test(html) || /id=["']contact["']/i.test(html);
  if (!hasContactForm) warnings.push("Missing contact form or #contact CTA section.");

  // 4. Business Name Branding Match
  const bizTokens = params.businessName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  const primaryToken = bizTokens[0] || params.businessName.toLowerCase().trim();
  const hasBusinessName = primaryToken.length > 0 && lower.includes(primaryToken);
  if (!hasBusinessName) warnings.push(`Could not locate "${params.businessName}" branding inside page.`);

  // 5. Balanced core structure tags (H1 present + matched script/style tags)
  const openScripts = (html.match(/<script[\s>]/gi) ?? []).length;
  const closeScripts = (html.match(/<\/script>/gi) ?? []).length;
  const hasBalancedTags = /<h1[\s>]/i.test(html) && openScripts === closeScripts;
  if (!hasBalancedTags) warnings.push("Missing hero <h1> headline or unbalanced <script> tags.");

  // 6. Zero Placeholder / Lorem Ipsum Leaks
  const hitPlaceholder = PLACEHOLDER_PATTERNS.find((p) => p.rx.test(html));
  const hasNoPlaceholderText = !hitPlaceholder;
  if (!hasNoPlaceholderText) warnings.push(`Detected ${hitPlaceholder.label}.`);

  // 7. Substantial rich content (not empty/truncated)
  const textContent = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const hasEnoughContent = html.length >= 4000 && textContent.length >= 600;
  if (!hasEnoughContent) {
    warnings.push(`HTML output appears truncated (${html.length} bytes / ${textContent.length} visible chars).`);
  }

  // 8. Zero Broken Stock External Image Hotlinks (only inline SVG, data:, or first-party /api/demo-image/ allowed)
  const imgSrcMatches = Array.from(html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)).map((m) => m[1]);
  const badImgs = imgSrcMatches.filter((src) => {
    const s = src.trim().toLowerCase();
    if (!s) return true;
    if (s.startsWith("data:image/")) return false;
    if (s.startsWith("/api/demo-image/") || s.includes("/api/demo-image/")) return false;
    return /^https?:\/\//i.test(s);
  });
  const hasNoBrokenExternalImages = badImgs.length === 0;
  if (!hasNoBrokenExternalImages) {
    warnings.push(`${badImgs.length} external hotlinked image URL(s) could break or 404.`);
  }

  const checks = {
    hasDoctypeAndHtml,
    hasViewportMeta,
    hasContactForm,
    hasBusinessName,
    hasBalancedTags,
    hasNoPlaceholderText,
    hasEnoughContent,
    hasNoBrokenExternalImages,
  };

  const vals = Object.values(checks);
  const passedCount = vals.filter(Boolean).length;
  const score = Math.round((passedCount / vals.length) * 100);
  const criticalFailed =
    !hasDoctypeAndHtml || !hasEnoughContent || !hasBusinessName || !hasNoPlaceholderText;
  const passed = !criticalFailed && score >= 75;

  return {
    passed,
    score,
    checks,
    warnings,
    checkedAt: new Date().toISOString(),
  };
}
