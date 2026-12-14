import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDefaultEmailAccount } from "@/lib/mail-accounts";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { isSafePublicHttpUrl } from "@/lib/security";
import {
  getEffectiveSettings,
  getIntegrationStatus,
  saveSettingsToDbAndEnv,
} from "@/lib/settings";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  serperApiKey: z.string().optional(),
  serpApiKey: z.string().optional(),
  googlePlacesApiKey: z.string().optional(),
  openaiApiKey: z.string().optional(),
  geminiApiKey: z.string().optional(),
  groqApiKey: z.string().optional(),
  openRouterApiKey: z.string().optional(),
  ollamaBaseUrl: z.string().optional(),
  ollamaModel: z.string().optional(),
  aiProvider: z.enum(["auto", "groq", "gemini", "openrouter", "ollama", "openai"]).optional(),
  websiteDesignStyle: z.enum(["3d_luxury", "clean_editorial"]).optional(),
  defaultOfferType: z.enum(["website", "erp_system", "ai_automation", "client_portal"]).optional(),
  defaultCountry: z.enum(["us", "ca", "gb", "au", "ae"]).optional(),
  outreachStyle: z.enum(["permission_first", "direct_demo"]).optional(),
  plainTextColdMode: z.boolean().optional(),
  emailAngle: z
    .enum(["quick_question", "operational_hook", "competitor_gap", "auto_rotate"])
    .optional(),
  sendInBusinessHoursOnly: z.boolean().optional(),
  agencyCaseStudies: z.string().max(3000).optional(),
  enableMailboxRotation: z.boolean().optional(),
  sendDelaySeconds: z.coerce.number().int().min(0).max(180).optional(),
  autoSyncReplies: z.boolean().optional(),
  alertEmail: z.string().optional(),
  enableEmailAlerts: z.boolean().optional(),
  demoHostingMode: z.enum(["built_in", "vercel_api"]).optional(),
  demoCustomBaseUrl: z.string().max(300).optional(),
  sheetsWebhookUrl: z.string().max(500).optional(),
  enableDemoAiImages: z.boolean().optional(),
  enableDemoVoiceAgent: z.boolean().optional(),
  vercelToken: z.string().optional(),
  vercelProjectId: z.string().optional(),
  smtpHost: z.string().optional(),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUser: z.string().optional(),
  smtpPass: z.string().optional(),
  resendApiKey: z.string().optional(),
  fromEmail: z.string().optional(),
  calendarBookingLink: z.string().optional(),
  agencyName: z.string().optional(),
  senderSignature: z.string().optional(),
  syncToEnvFile: z.boolean().optional(),
});

export async function GET() {
  try {
    const [settings, activeMailbox] = await Promise.all([
      getEffectiveSettings(),
      getDefaultEmailAccount(),
    ]);
    return NextResponse.json({
      settings,
      integrations: getIntegrationStatus(settings, activeMailbox),
    });
  } catch (err) {
    console.error("GET /api/settings error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid settings payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const rawWebhook = (parsed.data.sheetsWebhookUrl ?? "").trim();
    if (rawWebhook && !isSafePublicHttpUrl(rawWebhook)) {
      return NextResponse.json(
        { error: "Google Sheets / CRM Webhook URL must be a valid public https:// URL." },
        { status: 400 }
      );
    }

    const [{ settings, envSynced }, activeMailbox] = await Promise.all([
      saveSettingsToDbAndEnv(parsed.data),
      getDefaultEmailAccount(),
    ]);
    const integrations = getIntegrationStatus(settings, activeMailbox);
    emitRealtimeEvent({ type: "settings:updated", integrations });
    emitActivityLog({
      stage: null,
      level: "info",
      message: "Live API integrations updated from Settings.",
    });

    return NextResponse.json({
      success: true,
      envSynced,
      settings,
      integrations,
    });
  } catch (err) {
    console.error("POST /api/settings error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save settings" },
      { status: 500 }
    );
  }
}
