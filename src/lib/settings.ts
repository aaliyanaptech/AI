import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "./prisma";
import type { IntegrationStatusSummary, SettingsPayload } from "./types";

export interface EffectiveSettings extends SettingsPayload {
  updatedAt?: string;
}

let extraAiTableEnsured = false;

async function ensureExtraAiConfigTable(): Promise<void> {
  if (extraAiTableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ExtraAiConfig" (
      "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
      "groqApiKey" TEXT NOT NULL DEFAULT '',
      "openRouterApiKey" TEXT NOT NULL DEFAULT '',
      "ollamaBaseUrl" TEXT NOT NULL DEFAULT '',
      "ollamaModel" TEXT NOT NULL DEFAULT 'llama3.2',
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  extraAiTableEnsured = true;
}

function pick(dbVal: string | null | undefined, envKey: string, fallback = ""): string {
  const trimmedDb = (dbVal ?? "").trim();
  if (trimmedDb.length > 0) return trimmedDb;
  const envVal = (process.env[envKey] ?? "").trim();
  if (envVal.length > 0) return envVal;
  return fallback;
}

export async function getEffectiveSettings(): Promise<EffectiveSettings> {
  await ensureExtraAiConfigTable().catch(() => {});
  const [row, extraRows] = await Promise.all([
    prisma.appSettings.findUnique({ where: { id: "default" } }).catch(() => null),
    prisma
      .$queryRawUnsafe<
        Array<{
          groqApiKey: string;
          openRouterApiKey: string;
          ollamaBaseUrl: string;
          ollamaModel: string;
        }>
      >(`SELECT * FROM "ExtraAiConfig" WHERE "id" = 'default' LIMIT 1`)
      .catch(() => []),
  ]);

  const extra = extraRows[0];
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

  return {
    serpApiKey: pick(row?.serpApiKey, "SERPAPI_KEY"),
    googlePlacesApiKey: pick(row?.googlePlacesApiKey, "GOOGLE_PLACES_API_KEY"),
    openaiApiKey: pick(row?.openaiApiKey, "OPENAI_API_KEY"),
    geminiApiKey: pick(row?.geminiApiKey, "GEMINI_API_KEY"),
    groqApiKey: pick(extra?.groqApiKey, "GROQ_API_KEY"),
    openRouterApiKey: pick(extra?.openRouterApiKey, "OPENROUTER_API_KEY"),
    ollamaBaseUrl: pick(extra?.ollamaBaseUrl, "OLLAMA_BASE_URL"),
    ollamaModel: pick(extra?.ollamaModel, "OLLAMA_MODEL", "llama3.2"),
    aiProvider,
    vercelToken: pick(row?.vercelToken, "VERCEL_TOKEN"),
    vercelProjectId: pick(row?.vercelProjectId, "VERCEL_PROJECT_ID"),
    smtpHost: pick(row?.smtpHost, "SMTP_HOST"),
    smtpPort: row?.smtpPort ?? (Number(process.env.SMTP_PORT) || 587),
    smtpUser: pick(row?.smtpUser, "SMTP_USER"),
    smtpPass: pick(row?.smtpPass, "SMTP_PASS"),
    resendApiKey: pick(row?.resendApiKey, "RESEND_API_KEY"),
    fromEmail: pick(row?.fromEmail, "FROM_EMAIL"),
    calendarBookingLink: pick(row?.calendarBookingLink, "CALENDAR_BOOKING_LINK"),
    agencyName: pick(row?.agencyName, "AGENCY_NAME", "LeadForge Digital"),
    senderSignature: pick(row?.senderSignature, "SENDER_SIGNATURE", "LeadForge Digital").replace(
      /\\n/g,
      "\n"
    ),
    syncToEnvFile: row?.syncToEnvFile ?? true,
    updatedAt: row?.updatedAt?.toISOString(),
  };
}

export function getIntegrationStatus(
  settings: EffectiveSettings,
  activeMailbox?: { authType: string; provider: string } | null
): IntegrationStatusSummary {
  const leadScraper: IntegrationStatusSummary["leadScraper"] = settings.googlePlacesApiKey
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

  const deployment: IntegrationStatusSummary["deployment"] = settings.vercelToken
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
  const next: SettingsPayload = {
    serpApiKey: payload.serpApiKey ?? current.serpApiKey,
    googlePlacesApiKey: payload.googlePlacesApiKey ?? current.googlePlacesApiKey,
    openaiApiKey: payload.openaiApiKey ?? current.openaiApiKey,
    geminiApiKey: payload.geminiApiKey ?? current.geminiApiKey,
    groqApiKey: payload.groqApiKey ?? current.groqApiKey,
    openRouterApiKey: payload.openRouterApiKey ?? current.openRouterApiKey,
    ollamaBaseUrl: payload.ollamaBaseUrl ?? current.ollamaBaseUrl,
    ollamaModel: payload.ollamaModel ?? current.ollamaModel,
    aiProvider: payload.aiProvider ?? current.aiProvider,
    vercelToken: payload.vercelToken ?? current.vercelToken,
    vercelProjectId: payload.vercelProjectId ?? current.vercelProjectId,
    smtpHost: payload.smtpHost ?? current.smtpHost,
    smtpPort: Number(payload.smtpPort ?? current.smtpPort) || 587,
    smtpUser: payload.smtpUser ?? current.smtpUser,
    smtpPass: payload.smtpPass ?? current.smtpPass,
    resendApiKey: payload.resendApiKey ?? current.resendApiKey,
    fromEmail: payload.fromEmail ?? current.fromEmail,
    calendarBookingLink: payload.calendarBookingLink ?? current.calendarBookingLink,
    agencyName: payload.agencyName ?? current.agencyName,
    senderSignature: payload.senderSignature ?? current.senderSignature,
    syncToEnvFile: payload.syncToEnvFile ?? current.syncToEnvFile,
  };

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

  const nowIso = new Date().toISOString();
  await prisma.$executeRawUnsafe(
    `INSERT INTO "ExtraAiConfig" ("id", "groqApiKey", "openRouterApiKey", "ollamaBaseUrl", "ollamaModel", "updatedAt")
     VALUES ('default', ?, ?, ?, ?, ?)
     ON CONFLICT("id") DO UPDATE SET
       "groqApiKey" = excluded."groqApiKey",
       "openRouterApiKey" = excluded."openRouterApiKey",
       "ollamaBaseUrl" = excluded."ollamaBaseUrl",
       "ollamaModel" = excluded."ollamaModel",
       "updatedAt" = excluded."updatedAt"`,
    next.groqApiKey,
    next.openRouterApiKey,
    next.ollamaBaseUrl,
    next.ollamaModel || "llama3.2",
    nowIso
  );

  let envSynced = false;
  if (next.syncToEnvFile) {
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
  return val.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/"/g, '\\"');
}

async function syncEnvFile(settings: SettingsPayload): Promise<void> {
  const envPath = path.join(process.cwd(), ".env");
  let existing = "";
  try {
    existing = await fs.readFile(envPath, "utf8");
  } catch {
    existing = 'DATABASE_URL="file:./dev.db"\n';
  }

  const updates: Record<string, string> = {
    SERPAPI_KEY: settings.serpApiKey,
    GOOGLE_PLACES_API_KEY: settings.googlePlacesApiKey,
    OPENAI_API_KEY: settings.openaiApiKey,
    GEMINI_API_KEY: settings.geminiApiKey,
    GROQ_API_KEY: settings.groqApiKey,
    OPENROUTER_API_KEY: settings.openRouterApiKey,
    OLLAMA_BASE_URL: settings.ollamaBaseUrl,
    OLLAMA_MODEL: settings.ollamaModel,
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
