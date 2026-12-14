import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getDefaultEmailAccount,
  listEmailAccounts,
  upsertEmailAccount,
  type EmailAccountRecord,
} from "@/lib/mail-accounts";
import { getOAuthRedirectUri, listAllOAuthConfigs, resolvePublicOrigin } from "@/lib/oauth-mail";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings, getIntegrationStatus } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const accountSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1, "Account label is required").max(80),
  provider: z.enum([
    "gmail",
    "yahoo",
    "hostinger",
    "outlook",
    "zoho",
    "icloud",
    "resend",
    "custom_smtp",
  ]),
  authType: z.enum(["smtp", "resend", "oauth2"]).optional(),
  displayName: z.string().trim().min(1, "Sender name is required").max(80),
  email: z.string().trim().email("Enter a valid sender email address"),
  replyTo: z.string().trim().optional().default(""),
  smtpHost: z.string().trim().optional().default(""),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().default(465),
  smtpSecure: z.boolean().optional().default(true),
  smtpUser: z.string().trim().optional().default(""),
  smtpPass: z.string().optional().default(""),
  resendApiKey: z.string().optional().default(""),
  sigFullName: z.string().optional().default(""),
  sigTitle: z.string().optional().default(""),
  sigCompany: z.string().optional().default(""),
  sigPhone: z.string().optional().default(""),
  sigWebsite: z.string().optional().default(""),
  sigLinkedin: z.string().optional().default(""),
  sigCustomNote: z.string().optional().default(""),
  sigIncludeHtml: z.boolean().optional().default(true),
  isDefault: z.boolean().optional().default(false),
  dailyLimit: z.coerce.number().int().min(1).max(500).optional(),
  rotationEnabled: z.boolean().optional(),
  warmupEnabled: z.boolean().optional(),
});

function sanitizeAccountForClient(acc: EmailAccountRecord) {
  return {
    ...acc,
    hasPassword: acc.smtpPass.length > 0,
    hasResendKey: acc.resendApiKey.length > 0,
    hasOAuthToken: acc.oauthAccessToken.length > 0 || acc.oauthRefreshToken.length > 0,
    smtpPass: "",
    resendApiKey: "",
    oauthAccessToken: "",
    oauthRefreshToken: "",
  };
}

export async function GET(req: NextRequest) {
  try {
    const origin = resolvePublicOrigin(req);
    const [accounts, settings, activeMailbox, oauthConfigs] = await Promise.all([
      listEmailAccounts(),
      getEffectiveSettings(),
      getDefaultEmailAccount(),
      listAllOAuthConfigs(),
    ]);

    return NextResponse.json({
      accounts: accounts.map(sanitizeAccountForClient),
      oauthConfigs: oauthConfigs.map((c) => ({
        ...c,
        redirectUri: getOAuthRedirectUri(origin, c.provider),
      })),
      integrations: getIntegrationStatus(settings, activeMailbox),
      agencyName: settings.agencyName,
    });
  } catch (err) {
    console.error("GET /api/mail-accounts error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load email accounts" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = accountSchema.safeParse(body);
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
      return NextResponse.json(
        { error: firstErr || "Please check your mailbox fields", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const existingAccount = data.id
      ? (await listEmailAccounts()).find((a) => a.id === data.id) ?? null
      : null;
    if (data.id && !existingAccount) {
      return NextResponse.json({ error: "Mailbox account not found" }, { status: 404 });
    }
    if (!existingAccount && data.authType !== "oauth2") {
      if (data.provider === "resend" && !data.resendApiKey.trim()) {
        return NextResponse.json({ error: "Resend API Key is required" }, { status: 400 });
      }
      if (data.provider !== "resend" && (!data.smtpHost.trim() || !data.smtpPass.trim())) {
        return NextResponse.json(
          { error: "SMTP Host and Password / App Password are required" },
          { status: 400 }
        );
      }
    }

    const saved = await upsertEmailAccount(data);
    const [accounts, settings, activeMailbox] = await Promise.all([
      listEmailAccounts(),
      getEffectiveSettings(),
      getDefaultEmailAccount(),
    ]);
    const integrations = getIntegrationStatus(settings, activeMailbox);

    emitRealtimeEvent({ type: "settings:updated", integrations });
    emitActivityLog({
      stage: null,
      level: "success",
      message: `Saved ${saved.provider.toUpperCase()} mailbox: ${saved.email}${saved.isDefault ? " (Active Sender)" : ""}.`,
    });

    return NextResponse.json({
      success: true,
      account: sanitizeAccountForClient(saved),
      accounts: accounts.map(sanitizeAccountForClient),
      integrations,
    });
  } catch (err) {
    console.error("POST /api/mail-accounts error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save email account" },
      { status: 500 }
    );
  }
}
