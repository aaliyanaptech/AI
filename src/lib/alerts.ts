import { sendTransactionalEmail } from "./email-sender";
import { getDefaultEmailAccount } from "./mail-accounts";
import { emitActivityLog } from "./realtime";
import { getEffectiveSettings, type EffectiveSettings } from "./settings";

export type HotLeadAlertType =
  | "DEMO_CLAIMED"
  | "VOICE_RECEPTIONIST_CLAIMED"
  | "PROPOSAL_ACCEPTED"
  | "DEMO_CLICKED"
  | "HOT_OPENER"
  | "CLIENT_REPLIED";

export interface HotLeadAlertTarget {
  id: string;
  businessName: string;
  category?: string | null;
  city?: string | null;
  extractedEmail?: string | null;
  phone?: string | null;
  demoUrl?: string | null;
  openCount?: number;
  clickCount?: number;
}

/**
 * Sends a clean, instant notification email to the agency owner's mobile inbox
 * whenever a high-intent buyer signal occurs (Demo Claimed, Proposal Selected,
 * Demo Link Clicked, 2x+ Repeat Opener, or Inbound Reply). Never throws.
 */
export async function sendHotLeadAlertEmail(params: {
  eventType: HotLeadAlertType;
  lead: HotLeadAlertTarget;
  detail?: string;
  appOrigin?: string;
  settings?: EffectiveSettings;
}): Promise<boolean> {
  try {
    const settings = params.settings ?? (await getEffectiveSettings());
    if (!settings.enableEmailAlerts) return false;

    const activeMailbox = await getDefaultEmailAccount().catch(() => null);
    const destination = (
      settings.alertEmail ||
      activeMailbox?.email ||
      settings.fromEmail ||
      settings.smtpUser ||
      ""
    ).trim();

    if (!destination || !destination.includes("@")) return false;

    const { eventType, lead, detail, appOrigin } = params;
    let subject = "";
    let headline = "";

    switch (eventType) {
      case "DEMO_CLAIMED":
        subject = `HOT LEAD: ${lead.businessName} clicked CLAIM THIS WEBSITE`;
        headline = `${lead.businessName} just submitted the floating "Claim This Website" form on their live demo!`;
        break;
      case "VOICE_RECEPTIONIST_CLAIMED":
        subject = `HOT LEAD: ${lead.businessName} requested 24/7 AI Voice Receptionist`;
        headline = `${lead.businessName} just submitted the "Claim This AI Receptionist" setup request on their live Voice AI demo!`;
        break;
      case "PROPOSAL_ACCEPTED":
        subject = `DEAL READY: ${lead.businessName} approved a Proposal Package`;
        headline = `${lead.businessName} just selected a pricing package on their custom proposal page!`;
        break;
      case "DEMO_CLICKED":
        subject = `HOT LEAD: ${lead.businessName} clicked their live Vercel demo (${lead.clickCount ?? 1}x)`;
        headline = `${lead.businessName} is actively viewing their custom website demo right now.`;
        break;
      case "HOT_OPENER":
        subject = `WARM LEAD: ${lead.businessName} opened your email ${lead.openCount ?? 2}x`;
        headline = `${lead.businessName} has re-opened your outreach email (${lead.openCount ?? 2}x) — great time to bump or call!`;
        break;
      case "CLIENT_REPLIED":
        subject = `NEW REPLY: ${lead.businessName} replied to your outreach`;
        headline = `${lead.businessName} just replied — follow-ups were auto-stopped and an AI reply draft is ready.`;
        break;
    }

    const lines = [
      headline,
      "",
      `Business: ${lead.businessName}${lead.category ? ` (${lead.category})` : ""}`,
      lead.city ? `Location: ${lead.city}` : null,
      lead.extractedEmail ? `Contact Email: ${lead.extractedEmail}` : null,
      lead.phone ? `Phone: ${lead.phone}` : null,
      lead.demoUrl ? `Live Demo URL: ${lead.demoUrl}` : null,
      detail ? `\nDetails:\n${detail}` : null,
      appOrigin ? `\nOpen Pipeline Dashboard: ${appOrigin.replace(/\/$/, "")}` : null,
    ].filter((x): x is string => x !== null);

    await sendTransactionalEmail({
      to: destination,
      subject,
      text: lines.join("\n"),
      settings,
      ignoreDailyLimit: true,
      skipSentSync: true,
    });

    emitActivityLog({
      stage: 7,
      level: "info",
      leadId: lead.id,
      message: `Sent instant ${eventType.replace(/_/g, " ")} alert email to ${destination}.`,
    });

    return true;
  } catch (err) {
    emitActivityLog({
      stage: 7,
      level: "warning",
      leadId: params.lead.id,
      message: `Hot lead alert email failed (${params.eventType}): ${err instanceof Error ? err.message : "check mailbox in /mail or Alert Email in /settings"}`,
    });
    return false;
  }
}
