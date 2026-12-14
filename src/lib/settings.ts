import fs from "node:fs/promises";
import path from "node:path";
import { normalizeCountryCode, normalizeOfferTrack } from "./offer-country";
import { prisma } from "./prisma";
import type { IntegrationStatusSummary, SettingsPayload } from "./types";

export interface EffectiveSettings extends SettingsPayload {
  updatedAt?: string;
}

async function ensureExtraAiConfigTable(): Promise<void> {
  // Managed natively by Prisma schema on PostgreSQL
}

function pick(
  rowExists: boolean,
  dbVal: string | null | undefined,
  envKey: string,
  fallback = ""
): string {
  const trimmedDb = (dbVal ?? "").trim();
  if (trimmedDb.length > 0) return trimmedDb;
  if (rowExists) return fallback;
  const envVal = (process.env[envKey] ?? "").trim();
  if (envVal.length > 0) return envVal;
  return fallback;
}

export async function getEffectiveSettings(): Promise<EffectiveSettings> {
  const [row, extra] = await Promise.all([
    prisma.appSettings.findUnique({ where: { id: "default" } }).catch(() => null),
    prisma.extraAiConfig.findUnique({ where: { id: "default" } }).catch(() => null),
  ]);

  const rowExists = Boolean(row);
  const extraExists = Boolean(extra);
  const aiProviderRaw = row?.aiProvider ?? "auto";
  const validProviders: EffectiveSettings["aiProvider"][] = [
    "auto",
    "groq",
    "gemini",
    "openrouter",
    "ollama",
    "openai",
  ];
  const aiProvider: EffectiveSettings["aiProvider"] = validProviders.includes(
    aiProviderRaw as EffectiveSettings["aiProvider"]
  )
    ? (aiProviderRaw as EffectiveSettings["aiProvider"])
    : "auto";

  const outreachStyle: EffectiveSettings["outreachStyle"] =
    extra?.outreachStyle === "direct_demo" ? "direct_demo" : "permission_first";

  const websiteDesignStyle: EffectiveSettings["websiteDesignStyle"] =
    extra?.websiteDesignStyle === "clean_editorial" ? "clean_editorial" : "3d_luxury";
  const defaultOfferType = normalizeOfferTrack(extra?.defaultOfferType);
  const defaultCountry = normalizeCountryCode(extra?.defaultCountry);
  const validAngles: EffectiveSettings["emailAngle"][] = [
    "quick_question",
    "operational_hook",
    "competitor_gap",
    "auto_rotate",
  ];
  const emailAngle: EffectiveSettings["emailAngle"] = validAngles.includes(
    (extra?.emailAngle ?? "quick_question") as EffectiveSettings["emailAngle"]
  )
    ? ((extra?.emailAngle ?? "quick_question") as EffectiveSettings["emailAngle"])
    : "quick_question";

  const hostVercelProjectId = (process.env.VERCEL_PROJECT_ID ?? "").trim();
  const rawVercelProjectId =
    process.env.VERCEL === "1"
      ? (row?.vercelProjectId ?? "").trim()
      : pick(rowExists, row?.vercelProjectId, "VERCEL_PROJECT_ID");
  const safeVercelProjectId =
    hostVercelProjectId && rawVercelProjectId === hostVercelProjectId ? "" : rawVercelProjectId;

  const rawDemoMode = (
    extra?.demoHostingMode ??
    process.env.DEMO_HOSTING_MODE ??
    "built_in"
  ).trim();
  const demoHostingMode: EffectiveSettings["demoHostingMode"] =
    rawDemoMode === "vercel_api" ? "vercel_api" : "built_in";
  const demoCustomBaseUrl = pick(
    extraExists,
    extra?.demoCustomBaseUrl,
    "DEMO_BASE_URL"
  ).replace(/\/+$/, "");

  return {
    serperApiKey: pick(extraExists, extra?.serperApiKey, "SERPER_API_KEY"),
    serpApiKey: pick(rowExists, row?.serpApiKey, "SERPAPI_KEY"),
    googlePlacesApiKey: pick(rowExists, row?.googlePlacesApiKey, "GOOGLE_PLACES_API_KEY"),
    openaiApiKey: pick(rowExists, row?.openaiApiKey, "OPENAI_API_KEY"),
    geminiApiKey: pick(rowExists, row?.geminiApiKey, "GEMINI_API_KEY"),
    groqApiKey: pick(extraExists, extra?.groqApiKey, "GROQ_API_KEY"),
    openRouterApiKey: pick(extraExists, extra?.openRouterApiKey, "OPENROUTER_API_KEY"),
    ollamaBaseUrl: pick(extraExists, extra?.ollamaBaseUrl, "OLLAMA_BASE_URL"),
    ollamaModel: pick(extraExists, extra?.ollamaModel, "OLLAMA_MODEL", "llama3.2"),
    aiProvider,
    websiteDesignStyle,
    defaultOfferType,
    defaultCountry,
    outreachStyle,
    plainTextColdMode: extra?.plainTextColdMode ?? true,
    emailAngle,
    sendInBusinessHoursOnly: extra?.sendInBusinessHoursOnly ?? false,
    agencyCaseStudies: (extra?.agencyCaseStudies ?? "").trim(),
    enableMailboxRotation: extra?.enableMailboxRotation ?? false,
    sendDelaySeconds: Math.max(0, Math.min(180, extra?.sendDelaySeconds ?? 25)),
    autoSyncReplies: extra?.autoSyncReplies ?? true,
    alertEmail: (extra?.alertEmail?.trim() || process.env.ALERT_EMAIL || "").trim(),
    enableEmailAlerts: extra?.enableEmailAlerts ?? true,
    demoHostingMode,
    demoCustomBaseUrl,
    sheetsWebhookUrl: (extra?.sheetsWebhookUrl ?? "").trim(),
    enableDemoAiImages: extra?.enableDemoAiImages ?? true,
    enableDemoVoiceAgent: extra?.enableDemoVoiceAgent ?? true,
    vercelToken: pick(rowExists, row?.vercelToken, "VERCEL_TOKEN"),
    vercelProjectId: safeVercelProjectId,
    smtpHost: pick(rowExists, row?.smtpHost, "SMTP_HOST"),
    smtpPort: row?.smtpPort ?? (Number(process.env.SMTP_PORT) || 587),
    smtpUser: pick(rowExists, row?.smtpUser, "SMTP_USER"),
    smtpPass: pick(rowExists, row?.smtpPass, "SMTP_PASS"),
    resendApiKey: pick(rowExists, row?.resendApiKey, "RESEND_API_KEY"),
    fromEmail: pick(rowExists, row?.fromEmail, "FROM_EMAIL"),
    calendarBookingLink: pick(rowExists, row?.calendarBookingLink, "CALENDAR_BOOKING_LINK"),
    agencyName: pick(rowExists, row?.agencyName, "AGENCY_NAME", "LeadForge Digital"),
    senderSignature: pick(
      rowExists,
      row?.senderSignature,
      "SENDER_SIGNATURE",
      "LeadForge Digital"
    ).replace(/\\n/g, "\n"),
    syncToEnvFile: row?.syncToEnvFile ?? true,
    updatedAt: row?.updatedAt?.toISOString(),
  };
}

export function getIntegrationStatus(
  settings: EffectiveSettings,
  activeMailbox?: { authType: string; provider: string } | null
): IntegrationStatusSummary {
  const leadScraper: IntegrationStatusSummary["leadScraper"] = settings.serperApiKey
    ? "serper"
    : settings.googlePlacesApiKey
      ? "google_places"
      : settings.serpApiKey
        ? "serpapi"
        : "openstreetmap";

  let aiModel: IntegrationStatusSummary["aiModel"] = "unconfigured";
  if (settings.aiProvider === "groq" && settings.groqApiKey) aiModel = "groq";
  else if (settings.aiProvider === "gemini" && settings.geminiApiKey) aiModel = "gemini";
  else if (settings.aiProvider === "openrouter" && settings.openRouterApiKey)
    aiModel = "openrouter";
  else if (settings.aiProvider === "ollama" && settings.ollamaBaseUrl) aiModel = "ollama";
  else if (settings.aiProvider === "openai" && settings.openaiApiKey) aiModel = "openai";
  else if (settings.aiProvider === "auto") {
    if (settings.groqApiKey) aiModel = "groq";
    else if (settings.geminiApiKey) aiModel = "gemini";
    else if (settings.openRouterApiKey) aiModel = "openrouter";
    else if (settings.ollamaBaseUrl) aiModel = "ollama";
    else if (settings.openaiApiKey) aiModel = "openai";
  }

  const deployment: IntegrationStatusSummary["deployment"] =
    settings.demoHostingMode === "built_in"
      ? "built_in_edge"
      : settings.vercelToken
        ? "vercel"
        : "unconfigured";

  let emailSender: IntegrationStatusSummary["emailSender"] = "unconfigured";
  if (activeMailbox?.authType === "oauth2") {
    if (activeMailbox.provider === "gmail") emailSender = "oauth_gmail";
    else if (activeMailbox.provider === "outlook") emailSender = "oauth_outlook";
    else if (activeMailbox.provider === "yahoo") emailSender = "oauth_yahoo";
    else emailSender = "smtp";
  } else if (settings.resendApiKey) {
    emailSender = "resend";
  } else if (settings.smtpHost && settings.smtpUser && settings.smtpPass) {
    emailSender = "smtp";
  }

  return { leadScraper, aiModel, deployment, emailSender };
}

export async function saveSettingsToDbAndEnv(payload: Partial<SettingsPayload>): Promise<{
  settings: EffectiveSettings;
  envSynced: boolean;
}> {
  await ensureExtraAiConfigTable();
  const current = await getEffectiveSettings();
  const clean = (incoming: string | undefined, fallback: string) =>
    incoming !== undefined ? incoming.trim() : fallback;

  const next: SettingsPayload = {
    serperApiKey: clean(payload.serperApiKey, current.serperApiKey),
    serpApiKey: clean(payload.serpApiKey, current.serpApiKey),
    googlePlacesApiKey: clean(payload.googlePlacesApiKey, current.googlePlacesApiKey),
    openaiApiKey: clean(payload.openaiApiKey, current.openaiApiKey),
    geminiApiKey: clean(payload.geminiApiKey, current.geminiApiKey),
    groqApiKey: clean(payload.groqApiKey, current.groqApiKey),
    openRouterApiKey: clean(payload.openRouterApiKey, current.openRouterApiKey),
    ollamaBaseUrl: clean(payload.ollamaBaseUrl, current.ollamaBaseUrl),
    ollamaModel: clean(payload.ollamaModel, current.ollamaModel),
    aiProvider: payload.aiProvider ?? current.aiProvider,
    websiteDesignStyle: payload.websiteDesignStyle ?? current.websiteDesignStyle,
    defaultOfferType: payload.defaultOfferType ?? current.defaultOfferType,
    defaultCountry: payload.defaultCountry ?? current.defaultCountry,
    outreachStyle: payload.outreachStyle ?? current.outreachStyle,
    plainTextColdMode: payload.plainTextColdMode ?? current.plainTextColdMode,
    emailAngle: payload.emailAngle ?? current.emailAngle,
    sendInBusinessHoursOnly: payload.sendInBusinessHoursOnly ?? current.sendInBusinessHoursOnly,
    agencyCaseStudies:
      payload.agencyCaseStudies !== undefined
        ? payload.agencyCaseStudies.trim()
        : current.agencyCaseStudies,
    enableMailboxRotation: payload.enableMailboxRotation ?? current.enableMailboxRotation,
    sendDelaySeconds:
      payload.sendDelaySeconds !== undefined
        ? Math.max(0, Math.min(180, Math.round(Number(payload.sendDelaySeconds) || 0)))
        : current.sendDelaySeconds,
    autoSyncReplies: payload.autoSyncReplies ?? current.autoSyncReplies,
    alertEmail: clean(payload.alertEmail, current.alertEmail),
    enableEmailAlerts: payload.enableEmailAlerts ?? current.enableEmailAlerts,
    demoHostingMode: payload.demoHostingMode ?? current.demoHostingMode,
    demoCustomBaseUrl: clean(payload.demoCustomBaseUrl, current.demoCustomBaseUrl).replace(
      /\/+$/,
      ""
    ),
    sheetsWebhookUrl: clean(payload.sheetsWebhookUrl, current.sheetsWebhookUrl),
    enableDemoAiImages: payload.enableDemoAiImages ?? current.enableDemoAiImages,
    enableDemoVoiceAgent: payload.enableDemoVoiceAgent ?? current.enableDemoVoiceAgent,
    vercelToken: clean(payload.vercelToken, current.vercelToken),
    vercelProjectId: clean(payload.vercelProjectId, current.vercelProjectId),
    smtpHost: clean(payload.smtpHost, current.smtpHost),
    smtpPort: Number(payload.smtpPort ?? current.smtpPort) || 587,
    smtpUser: clean(payload.smtpUser, current.smtpUser),
    smtpPass: clean(payload.smtpPass, current.smtpPass),
    resendApiKey: clean(payload.resendApiKey, current.resendApiKey),
    fromEmail: clean(payload.fromEmail, current.fromEmail),
    calendarBookingLink: clean(payload.calendarBookingLink, current.calendarBookingLink),
    agencyName: clean(payload.agencyName, current.agencyName),
    senderSignature:
      payload.senderSignature !== undefined ? payload.senderSignature : current.senderSignature,
    syncToEnvFile: payload.syncToEnvFile ?? current.syncToEnvFile,
  };

  // Sync in-memory process.env immediately so cleared or updated keys never resurrect from stale env
  const liveEnvMap: Record<string, string> = {
    SERPER_API_KEY: next.serperApiKey,
    SERPAPI_KEY: next.serpApiKey,
    GOOGLE_PLACES_API_KEY: next.googlePlacesApiKey,
    OPENAI_API_KEY: next.openaiApiKey,
    GEMINI_API_KEY: next.geminiApiKey,
    GROQ_API_KEY: next.groqApiKey,
    OPENROUTER_API_KEY: next.openRouterApiKey,
    OLLAMA_BASE_URL: next.ollamaBaseUrl,
    OLLAMA_MODEL: next.ollamaModel,
    DEMO_HOSTING_MODE: next.demoHostingMode,
    DEMO_BASE_URL: next.demoCustomBaseUrl,
    VERCEL_TOKEN: next.vercelToken,
    // Never overwrite Vercel's host-injected VERCEL_PROJECT_ID when the user leaves custom project ID blank
    ...(process.env.VERCEL !== "1" || next.vercelProjectId
      ? { VERCEL_PROJECT_ID: next.vercelProjectId }
      : {}),
    SMTP_HOST: next.smtpHost,
    SMTP_PORT: String(next.smtpPort),
    SMTP_USER: next.smtpUser,
    SMTP_PASS: next.smtpPass,
    RESEND_API_KEY: next.resendApiKey,
    FROM_EMAIL: next.fromEmail,
    CALENDAR_BOOKING_LINK: next.calendarBookingLink,
    AGENCY_NAME: next.agencyName,
    SENDER_SIGNATURE: next.senderSignature,
  };
  for (const [k, v] of Object.entries(liveEnvMap)) {
    process.env[k] = v;
  }

  const prismaFields = {
    serpApiKey: next.serpApiKey,
    googlePlacesApiKey: next.googlePlacesApiKey,
    openaiApiKey: next.openaiApiKey,
    geminiApiKey: next.geminiApiKey,
    aiProvider: next.aiProvider,
    vercelToken: next.vercelToken,
    vercelProjectId: next.vercelProjectId,
    smtpHost: next.smtpHost,
    smtpPort: next.smtpPort,
    smtpUser: next.smtpUser,
    smtpPass: next.smtpPass,
    resendApiKey: next.resendApiKey,
    fromEmail: next.fromEmail,
    calendarBookingLink: next.calendarBookingLink,
    agencyName: next.agencyName,
    senderSignature: next.senderSignature,
    syncToEnvFile: next.syncToEnvFile,
  };

  await prisma.appSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...prismaFields },
    update: prismaFields,
  });

  await prisma.extraAiConfig.upsert({
    where: { id: "default" },
    create: {
      id: "default",
      groqApiKey: next.groqApiKey,
      openRouterApiKey: next.openRouterApiKey,
      ollamaBaseUrl: next.ollamaBaseUrl,
      ollamaModel: next.ollamaModel || "llama3.2",
      serperApiKey: next.serperApiKey,
      outreachStyle: next.outreachStyle,
      enableMailboxRotation: next.enableMailboxRotation,
      sendDelaySeconds: next.sendDelaySeconds,
      autoSyncReplies: next.autoSyncReplies,
      alertEmail: next.alertEmail,
      enableEmailAlerts: next.enableEmailAlerts,
      websiteDesignStyle: next.websiteDesignStyle,
      defaultOfferType: next.defaultOfferType,
      defaultCountry: next.defaultCountry,
      plainTextColdMode: next.plainTextColdMode,
      emailAngle: next.emailAngle,
      sendInBusinessHoursOnly: next.sendInBusinessHoursOnly,
      agencyCaseStudies: next.agencyCaseStudies,
      demoHostingMode: next.demoHostingMode,
      demoCustomBaseUrl: next.demoCustomBaseUrl,
      sheetsWebhookUrl: next.sheetsWebhookUrl,
      enableDemoAiImages: next.enableDemoAiImages,
      enableDemoVoiceAgent: next.enableDemoVoiceAgent,
    },
    update: {
      groqApiKey: next.groqApiKey,
      openRouterApiKey: next.openRouterApiKey,
      ollamaBaseUrl: next.ollamaBaseUrl,
      ollamaModel: next.ollamaModel || "llama3.2",
      serperApiKey: next.serperApiKey,
      outreachStyle: next.outreachStyle,
      enableMailboxRotation: next.enableMailboxRotation,
      sendDelaySeconds: next.sendDelaySeconds,
      autoSyncReplies: next.autoSyncReplies,
      alertEmail: next.alertEmail,
      enableEmailAlerts: next.enableEmailAlerts,
      websiteDesignStyle: next.websiteDesignStyle,
      defaultOfferType: next.defaultOfferType,
      defaultCountry: next.defaultCountry,
      plainTextColdMode: next.plainTextColdMode,
      emailAngle: next.emailAngle,
      sendInBusinessHoursOnly: next.sendInBusinessHoursOnly,
      agencyCaseStudies: next.agencyCaseStudies,
      demoHostingMode: next.demoHostingMode,
      demoCustomBaseUrl: next.demoCustomBaseUrl,
      sheetsWebhookUrl: next.sheetsWebhookUrl,
      enableDemoAiImages: next.enableDemoAiImages,
      enableDemoVoiceAgent: next.enableDemoVoiceAgent,
    },
  });

  let envSynced = false;
  if (next.syncToEnvFile && process.env.VERCEL !== "1") {
    try {
      await syncEnvFile(next);
      envSynced = true;
    } catch (err) {
      console.warn("Could not write .env file (non-fatal, saved in DB):", err);
    }
  }

  const updated = await getEffectiveSettings();
  return { settings: updated, envSynced };
}

function escapeEnvVal(val: string): string {
  return val
    .replace(/\\/g, "\\\\")
    .replace(/\r/g, "")
    .replace(/\n/g, "\\n")
    .replace(/"/g, '\\"');
}

async function syncEnvFile(settings: SettingsPayload): Promise<void> {
  const envPath = process.env.LEADFORGE_ENV_PATH || path.join(process.cwd(), ".env");
  let existing = "";
  try {
    existing = await fs.readFile(envPath, "utf8");
  } catch {
    existing = process.env.DATABASE_URL ? `DATABASE_URL="${process.env.DATABASE_URL}"\n` : "";
  }

  const updates: Record<string, string> = {
    SERPER_API_KEY: settings.serperApiKey,
    SERPAPI_KEY: settings.serpApiKey,
    GOOGLE_PLACES_API_KEY: settings.googlePlacesApiKey,
    OPENAI_API_KEY: settings.openaiApiKey,
    GEMINI_API_KEY: settings.geminiApiKey,
    GROQ_API_KEY: settings.groqApiKey,
    OPENROUTER_API_KEY: settings.openRouterApiKey,
    OLLAMA_BASE_URL: settings.ollamaBaseUrl,
    OLLAMA_MODEL: settings.ollamaModel,
    DEMO_HOSTING_MODE: settings.demoHostingMode,
    DEMO_BASE_URL: settings.demoCustomBaseUrl,
    VERCEL_TOKEN: settings.vercelToken,
    VERCEL_PROJECT_ID: settings.vercelProjectId,
    SMTP_HOST: settings.smtpHost,
    SMTP_PORT: String(settings.smtpPort),
    SMTP_USER: settings.smtpUser,
    SMTP_PASS: settings.smtpPass,
    RESEND_API_KEY: settings.resendApiKey,
    FROM_EMAIL: settings.fromEmail,
    CALENDAR_BOOKING_LINK: settings.calendarBookingLink,
    AGENCY_NAME: settings.agencyName,
    SENDER_SIGNATURE: settings.senderSignature,
  };

  const lines = existing.split(/\r?\n/);
  const seen = new Set<string>();

  const nextLines = lines.map((line) => {
    const match = line.match(/^([A-Z0-9_]+)=/);
    if (!match) return line;
    const key = match[1];
    if (key in updates) {
      seen.add(key);
      return `${key}="${escapeEnvVal(updates[key])}"`;
    }
    return line;
  });

  for (const [key, val] of Object.entries(updates)) {
    if (!seen.has(key)) {
      nextLines.push(`${key}="${escapeEnvVal(val)}"`);
    }
  }

  const finalText =
    nextLines.filter((l, i, arr) => i < arr.length - 1 || l !== "").join("\n") + "\n";
  await fs.writeFile(envPath, finalText, "utf8");
}
