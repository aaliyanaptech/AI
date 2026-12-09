/**
 * Shared defensive utilities (XSS-safe inline script JSON, SSRF public URL guard,
 * CRLF header sanitization, RFC-5322 display-name quoting, and safe HTML injection).
 */

export function safeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function stripHeaderCrlf(value: string): string {
  return value.replace(/[\r\n\0]+/g, " ").trim();
}

export function formatRfc5322From(displayName: string, email: string): string {
  const cleanEmail = stripHeaderCrlf(email);
  const cleanName = stripHeaderCrlf(displayName);
  if (!cleanName) return cleanEmail;
  if (/["\\,;:.<>()@[\]]/.test(cleanName)) {
    const quoted = cleanName.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `"${quoted}" <${cleanEmail}>`;
  }
  return `${cleanName} <${cleanEmail}>`;
}

export function isPrivateOrInternalHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::" ||
    h === "::1" ||
    h === "metadata.google.internal" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }

  // IPv4 private / loopback / link-local / CGNAT ranges
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // AWS/GCP/Azure IMDS
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  }

  // IPv6 loopback, link-local, unique-local, IPv4-mapped loopback
  if (h.includes(":")) {
    if (
      h === "::1" ||
      h.startsWith("fe80:") ||
      h.startsWith("fc") ||
      h.startsWith("fd") ||
      h.includes("::ffff:127.") ||
      h.includes("::ffff:10.") ||
      h.includes("::ffff:169.254.") ||
      h.includes("::ffff:192.168.")
    ) {
      return true;
    }
  }

  return false;
}

export function isSafePublicHttpUrl(raw?: string | null): boolean {
  const s = (raw ?? "").trim();
  if (!s) return false;
  try {
    const parsed = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (!parsed.hostname || !parsed.hostname.includes(".")) return false;
    if (isPrivateOrInternalHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function sanitizeHttpHref(raw?: string | null): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  try {
    const parsed = new URL(s);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Injects markup right before the LAST occurrence of a closing tag (e.g. "</body>" or "</head>")
 * without using String.prototype.replace special `$&` / `$$` patterns.
 */
export function injectBeforeLastTag(html: string, closingTagLower: string, snippet: string): string {
  const idx = html.toLowerCase().lastIndexOf(closingTagLower);
  if (idx === -1) {
    return `${html}\n${snippet}`;
  }
  return `${html.slice(0, idx)}${snippet}\n${html.slice(idx)}`;
}
