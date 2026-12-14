import { isSafePublicHttpUrl } from "./security";
import type { LeadDTO } from "./types";

export type SheetsSyncEvent =
  | "TEST_PING"
  | "DEMO_CLICKED"
  | "DEMO_CLAIMED"
  | "CLIENT_REPLIED"
  | "DEAL_WON"
  | "MANUAL_SYNC";

export interface SheetsSyncRow {
  event: SheetsSyncEvent;
  syncedAt: string;
  leadId: string;
  businessName: string;
  category: string;
  city: string;
  contactName: string;
  email: string;
  phone: string;
  leadScore: number;
  emailStatus: string;
  dealStage: string;
  dealValue: number;
  existingWebsite: string;
  demoUrl: string;
  compareUrl: string;
  pitchUrl: string;
  facebookUrl: string;
  instagramUrl: string;
  notes: string;
}

export function buildSheetsRowFromLead(
  lead: Partial<LeadDTO> & { id: string; slug?: string; businessName: string },
  event: SheetsSyncEvent,
  appOrigin = ""
): SheetsSyncRow {
  const origin = appOrigin.replace(/\/$/, "");
  const slug = lead.slug || "";
  return {
    event,
    syncedAt: new Date().toISOString(),
    leadId: lead.id,
    businessName: lead.businessName,
    category: lead.category || "",
    city: lead.city || "",
    contactName: lead.contactName || "",
    email: lead.extractedEmail || "",
    phone: lead.phone || "",
    leadScore: typeof lead.leadScore === "number" ? lead.leadScore : 0,
    emailStatus: lead.emailStatus || "NOT_SENT",
    dealStage: lead.dealStage || "",
    dealValue: typeof lead.dealValue === "number" ? lead.dealValue : 0,
    existingWebsite: lead.existingWebsite || "",
    demoUrl: lead.demoUrl || (origin && slug ? `${origin}/demo/${slug}` : ""),
    compareUrl: origin && slug ? `${origin}/compare/${slug}` : "",
    pitchUrl: origin && slug ? `${origin}/pitch/${slug}` : "",
    facebookUrl: lead.facebookUrl || "",
    instagramUrl: lead.instagramUrl || "",
    notes: lead.privateNotes || lead.meetingNotes || "",
  };
}

/**
 * Pushes one or many LeadForge CRM rows to a user-configured Google Sheets Apps Script Web App,
 * Make.com, Zapier, or HubSpot webhook URL (SSRF-guarded, 7s timeout, fire-and-forget safe).
 */
export async function pushRowsToSheetsWebhook(params: {
  webhookUrl: string;
  event: SheetsSyncEvent;
  rows: SheetsSyncRow[];
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const url = (params.webhookUrl || "").trim();
  if (!url) {
    return { ok: false, error: "No Google Sheets / CRM Webhook URL configured in Settings." };
  }
  if (!isSafePublicHttpUrl(url)) {
    return { ok: false, error: "Webhook URL must be a valid public https:// URL." };
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "LeadForgeAI-SheetsSync/1.0",
      },
      body: JSON.stringify({
        source: "LeadForge AI",
        event: params.event,
        count: params.rows.length,
        sentAt: new Date().toISOString(),
        lead: params.rows.length === 1 ? params.rows[0] : undefined,
        rows: params.rows,
      }),
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return {
        ok: false,
        status: res.status,
        error: `Webhook returned HTTP ${res.status}${txt ? `: ${txt.slice(0, 120)}` : ""}`,
      };
    }

    return { ok: true, status: res.status };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Webhook request failed",
    };
  }
}

export async function syncLeadToSheetsWebhook(params: {
  webhookUrl: string;
  event: SheetsSyncEvent;
  lead: Partial<LeadDTO> & { id: string; slug?: string; businessName: string };
  appOrigin?: string;
}): Promise<void> {
  const url = (params.webhookUrl || "").trim();
  if (!url || !isSafePublicHttpUrl(url)) return;
  const row = buildSheetsRowFromLead(params.lead, params.event, params.appOrigin || "");
  await pushRowsToSheetsWebhook({
    webhookUrl: url,
    event: params.event,
    rows: [row],
  }).catch(() => {});
}

export const GOOGLE_APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var payload = JSON.parse(e.postData.contents);
  var rows = payload.rows || (payload.lead ? [payload.lead] : []);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(["Synced At","Event","Business","Category","City","Contact","Email","Phone","Gold Score","Email Status","Deal Stage","Deal Value","Demo URL","Compare URL","Pitch URL","Facebook","Instagram","Notes"]);
  }
  rows.forEach(function(r) {
    sheet.appendRow([r.syncedAt, r.event, r.businessName, r.category, r.city, r.contactName, r.email, r.phone, r.leadScore, r.emailStatus, r.dealStage, r.dealValue, r.demoUrl, r.compareUrl, r.pitchUrl, r.facebookUrl, r.instagramUrl, r.notes]);
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true, added: rows.length })).setMimeType(ContentService.MimeType.JSON);
}`;
