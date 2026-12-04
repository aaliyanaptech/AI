export interface SignatureConfig {
  fullName: string;
  title: string;
  company: string;
  phone: string;
  website: string;
  linkedin?: string;
  customNote: string;
  includeHtml: boolean;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  return trimmed.startsWith("http://") || trimmed.startsWith("https://")
    ? trimmed
    : `https://${trimmed}`;
}

export function hasSignatureContent(sig: SignatureConfig): boolean {
  return Boolean(
    sig.fullName.trim() ||
      sig.title.trim() ||
      sig.company.trim() ||
      sig.phone.trim() ||
      sig.website.trim() ||
      (sig.linkedin ?? "").trim() ||
      sig.customNote.trim()
  );
}

export function buildPlainTextSignature(sig: SignatureConfig): string {
  const lines: string[] = [];
  if (sig.fullName.trim()) lines.push(sig.fullName.trim());
  const roleParts = [sig.title.trim(), sig.company.trim()].filter(Boolean);
  if (roleParts.length > 0) lines.push(roleParts.join(" | "));
  const contactParts = [
    sig.phone.trim(),
    sig.website.trim(),
    (sig.linkedin ?? "").trim(),
  ].filter(Boolean);
  if (contactParts.length > 0) lines.push(contactParts.join(" · "));
  if (sig.customNote.trim()) lines.push(sig.customNote.trim());
  return lines.join("\n");
}

export function buildHtmlSignature(sig: SignatureConfig): string {
  if (!hasSignatureContent(sig)) return "";

  const nameHtml = sig.fullName.trim()
    ? `<div style="font-size:15px;font-weight:700;color:#111827;line-height:1.3;">${escapeHtml(sig.fullName.trim())}</div>`
    : "";

  const roleParts = [sig.title.trim(), sig.company.trim()].filter(Boolean);
  const roleHtml =
    roleParts.length > 0
      ? `<div style="font-size:13px;color:#4b5563;margin-top:2px;">${escapeHtml(roleParts.join(" · "))}</div>`
      : "";

  const contactBits: string[] = [];
  if (sig.phone.trim()) {
    const telHref = sig.phone.trim().replace(/[^0-9+]/g, "");
    contactBits.push(
      `<a href="tel:${escapeHtml(telHref)}" style="color:#ea580c;text-decoration:none;font-weight:600;">${escapeHtml(sig.phone.trim())}</a>`
    );
  }
  if (sig.website.trim()) {
    const href = normalizeUrl(sig.website);
    const display = sig.website.trim().replace(/^https?:\/\//i, "").replace(/\/$/, "");
    contactBits.push(
      `<a href="${escapeHtml(href)}" style="color:#ea580c;text-decoration:none;font-weight:600;">${escapeHtml(display)}</a>`
    );
  }
  if ((sig.linkedin ?? "").trim()) {
    const href = normalizeUrl(sig.linkedin!);
    contactBits.push(
      `<a href="${escapeHtml(href)}" style="color:#0a66c2;text-decoration:none;font-weight:600;">LinkedIn</a>`
    );
  }

  const contactHtml =
    contactBits.length > 0
      ? `<div style="font-size:12px;color:#6b7280;margin-top:6px;">${contactBits.join(' &nbsp;·&nbsp; ')}</div>`
      : "";

  const noteHtml = sig.customNote.trim()
    ? `<div style="font-size:12px;color:#6b7280;margin-top:6px;font-style:italic;">${escapeHtml(sig.customNote.trim()).replace(/\n/g, "<br />")}</div>`
    : "";

  return `<table cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border-collapse:collapse;font-family:Inter,system-ui,-apple-system,sans-serif;">
  <tr>
    <td style="width:3px;background-color:#f97316;border-radius:2px;"></td>
    <td style="padding-left:14px;">
      ${nameHtml}
      ${roleHtml}
      ${contactHtml}
      ${noteHtml}
    </td>
  </tr>
</table>`;
}
