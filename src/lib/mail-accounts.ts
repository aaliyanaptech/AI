import crypto from "node:crypto";
import { prisma } from "./prisma";
import type { MailProviderId } from "./mail-providers";
import { buildPlainTextSignature, type SignatureConfig } from "./signature";
import { saveSettingsToDbAndEnv } from "./settings";

export type MailAuthType = "smtp" | "resend" | "oauth2";

export interface EmailAccountRecord {
  id: string;
  label: string;
  provider: MailProviderId;
  authType: MailAuthType;
  displayName: string;
  email: string;
  replyTo: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPass: string;
  resendApiKey: string;
  oauthAccessToken: string;
  oauthRefreshToken: string;
  oauthTokenExpiresAt: string | null;
  oauthScope: string;
  sigFullName: string;
  sigTitle: string;
  sigCompany: string;
  sigPhone: string;
  sigWebsite: string;
  sigLinkedin: string;
  sigCustomNote: string;
  sigIncludeHtml: boolean;
  isDefault: boolean;
  isVerified: boolean;
  lastVerifiedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertEmailAccountInput {
  id?: string;
  label: string;
  provider: MailProviderId;
  authType?: MailAuthType;
  displayName: string;
  email: string;
  replyTo?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  resendApiKey?: string;
  sigFullName?: string;
  sigTitle?: string;
  sigCompany?: string;
  sigPhone?: string;
  sigWebsite?: string;
  sigLinkedin?: string;
  sigCustomNote?: string;
  sigIncludeHtml?: boolean;
  isDefault?: boolean;
}

interface RawRow {
  id: string;
  label: string;
  provider: string;
  authType?: string | null;
  displayName: string;
  email: string;
  replyTo: string | null;
  smtpHost: string | null;
  smtpPort: number | bigint;
  smtpSecure: number | boolean;
  smtpUser: string | null;
  smtpPass: string | null;
  resendApiKey: string | null;
  oauthAccessToken?: string | null;
  oauthRefreshToken?: string | null;
  oauthTokenExpiresAt?: string | null;
  oauthScope?: string | null;
  sigFullName: string | null;
  sigTitle: string | null;
  sigCompany: string | null;
  sigPhone: string | null;
  sigWebsite: string | null;
  sigLinkedin?: string | null;
  sigCustomNote: string | null;
  sigIncludeHtml: number | boolean;
  isDefault: number | boolean;
  isVerified: number | boolean;
  lastVerifiedAt: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

let tableEnsured = false;

export async function ensureEmailAccountTable(): Promise<void> {
  if (tableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "EmailAccount" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "label" TEXT NOT NULL,
      "provider" TEXT NOT NULL,
      "authType" TEXT NOT NULL DEFAULT 'smtp',
      "displayName" TEXT NOT NULL,
      "email" TEXT NOT NULL,
      "replyTo" TEXT,
      "smtpHost" TEXT,
      "smtpPort" INTEGER NOT NULL DEFAULT 465,
      "smtpSecure" BOOLEAN NOT NULL DEFAULT true,
      "smtpUser" TEXT,
      "smtpPass" TEXT,
      "resendApiKey" TEXT,
      "oauthAccessToken" TEXT,
      "oauthRefreshToken" TEXT,
      "oauthTokenExpiresAt" DATETIME,
      "oauthScope" TEXT,
      "sigFullName" TEXT NOT NULL DEFAULT '',
      "sigTitle" TEXT NOT NULL DEFAULT '',
      "sigCompany" TEXT NOT NULL DEFAULT '',
      "sigPhone" TEXT NOT NULL DEFAULT '',
      "sigWebsite" TEXT NOT NULL DEFAULT '',
      "sigLinkedin" TEXT NOT NULL DEFAULT '',
      "sigCustomNote" TEXT NOT NULL DEFAULT '',
      "sigIncludeHtml" BOOLEAN NOT NULL DEFAULT true,
      "isDefault" BOOLEAN NOT NULL DEFAULT false,
      "isVerified" BOOLEAN NOT NULL DEFAULT false,
      "lastVerifiedAt" DATETIME,
      "lastError" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safe migration for pre-existing tables created before OAuth columns existed
  const cols = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
    `PRAGMA table_info("EmailAccount")`
  );
  const colNames = new Set(cols.map((c) => c.name));
  const migrations: Array<[string, string]> = [
    ["authType", `ALTER TABLE "EmailAccount" ADD COLUMN "authType" TEXT NOT NULL DEFAULT 'smtp'`],
    ["oauthAccessToken", `ALTER TABLE "EmailAccount" ADD COLUMN "oauthAccessToken" TEXT`],
    ["oauthRefreshToken", `ALTER TABLE "EmailAccount" ADD COLUMN "oauthRefreshToken" TEXT`],
    ["oauthTokenExpiresAt", `ALTER TABLE "EmailAccount" ADD COLUMN "oauthTokenExpiresAt" DATETIME`],
    ["oauthScope", `ALTER TABLE "EmailAccount" ADD COLUMN "oauthScope" TEXT`],
    ["sigLinkedin", `ALTER TABLE "EmailAccount" ADD COLUMN "sigLinkedin" TEXT NOT NULL DEFAULT ''`],
  ];
  for (const [col, sql] of migrations) {
    if (!colNames.has(col)) {
      await prisma.$executeRawUnsafe(sql);
    }
  }

  tableEnsured = true;
}

function toBool(v: number | boolean | null | undefined): boolean {
  return v === true || v === 1;
}

function toIso(v: string | Date | number | null | undefined): string | null {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "number") return new Date(v).toISOString();
  return String(v);
}

function mapRow(r: RawRow): EmailAccountRecord {
  const inferredAuth: MailAuthType =
    r.authType === "oauth2" || r.authType === "resend" || r.authType === "smtp"
      ? r.authType
      : r.provider === "resend"
        ? "resend"
        : "smtp";

  return {
    id: r.id,
    label: r.label,
    provider: r.provider as MailProviderId,
    authType: inferredAuth,
    displayName: r.displayName,
    email: r.email,
    replyTo: r.replyTo ?? "",
    smtpHost: r.smtpHost ?? "",
    smtpPort: Number(r.smtpPort) || 465,
    smtpSecure: toBool(r.smtpSecure),
    smtpUser: r.smtpUser ?? "",
    smtpPass: r.smtpPass ?? "",
    resendApiKey: r.resendApiKey ?? "",
    oauthAccessToken: r.oauthAccessToken ?? "",
    oauthRefreshToken: r.oauthRefreshToken ?? "",
    oauthTokenExpiresAt: toIso(r.oauthTokenExpiresAt),
    oauthScope: r.oauthScope ?? "",
    sigFullName: r.sigFullName ?? "",
    sigTitle: r.sigTitle ?? "",
    sigCompany: r.sigCompany ?? "",
    sigPhone: r.sigPhone ?? "",
    sigWebsite: r.sigWebsite ?? "",
    sigLinkedin: r.sigLinkedin ?? "",
    sigCustomNote: r.sigCustomNote ?? "",
    sigIncludeHtml: toBool(r.sigIncludeHtml),
    isDefault: toBool(r.isDefault),
    isVerified: toBool(r.isVerified),
    lastVerifiedAt: toIso(r.lastVerifiedAt),
    lastError: r.lastError ?? null,
    createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
  };
}

export function extractSignatureConfig(account: EmailAccountRecord): SignatureConfig {
  return {
    fullName: account.sigFullName,
    title: account.sigTitle,
    company: account.sigCompany,
    phone: account.sigPhone,
    website: account.sigWebsite,
    linkedin: account.sigLinkedin,
    customNote: account.sigCustomNote,
    includeHtml: account.sigIncludeHtml,
  };
}

export async function listEmailAccounts(): Promise<EmailAccountRecord[]> {
  await ensureEmailAccountTable();
  const rows = await prisma.$queryRawUnsafe<RawRow[]>(
    `SELECT * FROM "EmailAccount" ORDER BY "isDefault" DESC, "createdAt" DESC`
  );
  return rows.map(mapRow);
}

export async function getEmailAccountById(id: string): Promise<EmailAccountRecord | null> {
  await ensureEmailAccountTable();
  const rows = await prisma.$queryRawUnsafe<RawRow[]>(
    `SELECT * FROM "EmailAccount" WHERE "id" = ? LIMIT 1`,
    id
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getDefaultEmailAccount(): Promise<EmailAccountRecord | null> {
  await ensureEmailAccountTable();
  const rows = await prisma.$queryRawUnsafe<RawRow[]>(
    `SELECT * FROM "EmailAccount" ORDER BY "isDefault" DESC, "updatedAt" DESC LIMIT 1`
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

async function syncAccountToAppSettings(account: EmailAccountRecord): Promise<void> {
  const plainSig = buildPlainTextSignature(extractSignatureConfig(account));
  if (account.authType === "oauth2") {
    await saveSettingsToDbAndEnv({
      fromEmail: account.email,
      agencyName: account.sigCompany || account.displayName || undefined,
      senderSignature: plainSig || account.displayName,
    });
    return;
  }

  await saveSettingsToDbAndEnv({
    fromEmail: account.email,
    agencyName: account.sigCompany || account.displayName || undefined,
    senderSignature: plainSig || account.displayName,
    ...(account.provider === "resend"
      ? {
          resendApiKey: account.resendApiKey,
          smtpHost: "",
          smtpUser: "",
          smtpPass: "",
        }
      : {
          resendApiKey: "",
          smtpHost: account.smtpHost,
          smtpPort: account.smtpPort,
          smtpUser: account.smtpUser || account.email,
          smtpPass: account.smtpPass,
        }),
  });
}

export async function upsertEmailAccount(
  input: UpsertEmailAccountInput
): Promise<EmailAccountRecord> {
  await ensureEmailAccountTable();
  const existingAccounts = await listEmailAccounts();
  const nowIso = new Date().toISOString();

  const existing = input.id ? await getEmailAccountById(input.id) : null;
  const shouldBeDefault =
    input.isDefault === true || existingAccounts.length === 0 || Boolean(existing?.isDefault);

  if (shouldBeDefault) {
    await prisma.$executeRawUnsafe(`UPDATE "EmailAccount" SET "isDefault" = 0`);
  }

  const authType: MailAuthType =
    existing?.authType === "oauth2" && !input.smtpPass?.trim() && !input.resendApiKey?.trim()
      ? "oauth2"
      : input.authType ?? (input.provider === "resend" ? "resend" : "smtp");

  const smtpPort = Number(input.smtpPort) || (input.provider === "resend" ? 443 : 465);
  const smtpSecure = input.smtpSecure ?? smtpPort === 465;
  const smtpUser =
    authType === "smtp" ? input.smtpUser?.trim() || input.email.trim() : "";

  if (existing) {
    const nextPass =
      input.smtpPass && input.smtpPass.trim().length > 0 ? input.smtpPass.trim() : existing.smtpPass;
    const nextResend =
      input.resendApiKey && input.resendApiKey.trim().length > 0
        ? input.resendApiKey.trim()
        : existing.resendApiKey;

    await prisma.$executeRawUnsafe(
      `UPDATE "EmailAccount" SET
        "label" = ?, "provider" = ?, "authType" = ?, "displayName" = ?, "email" = ?, "replyTo" = ?,
        "smtpHost" = ?, "smtpPort" = ?, "smtpSecure" = ?, "smtpUser" = ?, "smtpPass" = ?,
        "resendApiKey" = ?, "sigFullName" = ?, "sigTitle" = ?, "sigCompany" = ?,
        "sigPhone" = ?, "sigWebsite" = ?, "sigLinkedin" = ?, "sigCustomNote" = ?, "sigIncludeHtml" = ?,
        "isDefault" = ?, "updatedAt" = ?
      WHERE "id" = ?`,
      input.label.trim(),
      input.provider,
      authType,
      input.displayName.trim(),
      input.email.trim(),
      input.replyTo?.trim() ?? "",
      input.smtpHost?.trim() ?? "",
      smtpPort,
      smtpSecure ? 1 : 0,
      smtpUser,
      nextPass,
      nextResend,
      input.sigFullName?.trim() ?? "",
      input.sigTitle?.trim() ?? "",
      input.sigCompany?.trim() ?? "",
      input.sigPhone?.trim() ?? "",
      input.sigWebsite?.trim() ?? "",
      input.sigLinkedin?.trim() ?? "",
      input.sigCustomNote?.trim() ?? "",
      input.sigIncludeHtml === false ? 0 : 1,
      shouldBeDefault ? 1 : 0,
      nowIso,
      existing.id
    );

    const updated = (await getEmailAccountById(existing.id))!;
    if (updated.isDefault) {
      await syncAccountToAppSettings(updated);
    }
    return updated;
  }

  const id = `mail_${crypto.randomBytes(8).toString("hex")}`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO "EmailAccount" (
      "id", "label", "provider", "authType", "displayName", "email", "replyTo",
      "smtpHost", "smtpPort", "smtpSecure", "smtpUser", "smtpPass", "resendApiKey",
      "sigFullName", "sigTitle", "sigCompany", "sigPhone", "sigWebsite", "sigLinkedin", "sigCustomNote",
      "sigIncludeHtml", "isDefault", "isVerified", "createdAt", "updatedAt"
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    input.label.trim(),
    input.provider,
    authType,
    input.displayName.trim(),
    input.email.trim(),
    input.replyTo?.trim() ?? "",
    input.smtpHost?.trim() ?? "",
    smtpPort,
    smtpSecure ? 1 : 0,
    smtpUser,
    input.smtpPass?.trim() ?? "",
    input.resendApiKey?.trim() ?? "",
    input.sigFullName?.trim() ?? "",
    input.sigTitle?.trim() ?? "",
    input.sigCompany?.trim() ?? "",
    input.sigPhone?.trim() ?? "",
    input.sigWebsite?.trim() ?? "",
    input.sigLinkedin?.trim() ?? "",
    input.sigCustomNote?.trim() ?? "",
    input.sigIncludeHtml === false ? 0 : 1,
    shouldBeDefault ? 1 : 0,
    0,
    nowIso,
    nowIso
  );

  const created = (await getEmailAccountById(id))!;
  if (created.isDefault) {
    await syncAccountToAppSettings(created);
  }
  return created;
}

export async function upsertOAuthEmailAccount(params: {
  provider: "gmail" | "outlook" | "yahoo";
  email: string;
  displayName: string;
  accessToken: string;
  refreshToken: string;
  expiresAtIso: string;
  scope: string;
}): Promise<EmailAccountRecord> {
  await ensureEmailAccountTable();
  const nowIso = new Date().toISOString();
  const existingRows = await prisma.$queryRawUnsafe<RawRow[]>(
    `SELECT * FROM "EmailAccount" WHERE lower("email") = lower(?) AND "provider" = ? LIMIT 1`,
    params.email,
    params.provider
  );

  await prisma.$executeRawUnsafe(`UPDATE "EmailAccount" SET "isDefault" = 0`);

  const providerLabelMap = {
    gmail: "Google Gmail",
    outlook: "Microsoft Outlook",
    yahoo: "Yahoo Mail",
  };

  if (existingRows[0]) {
    const existing = mapRow(existingRows[0]);
    const refreshToKeep = params.refreshToken || existing.oauthRefreshToken;
    await prisma.$executeRawUnsafe(
      `UPDATE "EmailAccount" SET
        "authType" = 'oauth2',
        "displayName" = ?,
        "oauthAccessToken" = ?,
        "oauthRefreshToken" = ?,
        "oauthTokenExpiresAt" = ?,
        "oauthScope" = ?,
        "isDefault" = 1,
        "isVerified" = 1,
        "lastVerifiedAt" = ?,
        "lastError" = NULL,
        "updatedAt" = ?
      WHERE "id" = ?`,
      params.displayName || existing.displayName,
      params.accessToken,
      refreshToKeep,
      params.expiresAtIso,
      params.scope,
      nowIso,
      nowIso,
      existing.id
    );
    const updated = (await getEmailAccountById(existing.id))!;
    await syncAccountToAppSettings(updated);
    return updated;
  }

  const id = `mail_${crypto.randomBytes(8).toString("hex")}`;
  const label = `${providerLabelMap[params.provider]} (${params.email.split("@")[0]})`;
  await prisma.$executeRawUnsafe(
    `INSERT INTO "EmailAccount" (
      "id", "label", "provider", "authType", "displayName", "email", "replyTo",
      "smtpHost", "smtpPort", "smtpSecure", "smtpUser", "smtpPass", "resendApiKey",
      "oauthAccessToken", "oauthRefreshToken", "oauthTokenExpiresAt", "oauthScope",
      "sigFullName", "sigTitle", "sigCompany", "sigPhone", "sigWebsite", "sigCustomNote",
      "sigIncludeHtml", "isDefault", "isVerified", "lastVerifiedAt", "createdAt", "updatedAt"
    ) VALUES (?, ?, ?, 'oauth2', ?, ?, '', '', 443, 1, ?, '', '', ?, ?, ?, ?, ?, '', '', '', '', '', 1, 1, 1, ?, ?, ?)`,
    id,
    label,
    params.provider,
    params.displayName || params.email.split("@")[0],
    params.email,
    params.email,
    params.accessToken,
    params.refreshToken,
    params.expiresAtIso,
    params.scope,
    params.displayName || "",
    nowIso,
    nowIso,
    nowIso
  );

  const created = (await getEmailAccountById(id))!;
  await syncAccountToAppSettings(created);
  return created;
}

export async function updateOAuthTokens(params: {
  id: string;
  accessToken: string;
  refreshToken?: string;
  expiresAtIso: string;
}): Promise<void> {
  await ensureEmailAccountTable();
  const nowIso = new Date().toISOString();
  if (params.refreshToken) {
    await prisma.$executeRawUnsafe(
      `UPDATE "EmailAccount" SET "oauthAccessToken" = ?, "oauthRefreshToken" = ?, "oauthTokenExpiresAt" = ?, "updatedAt" = ? WHERE "id" = ?`,
      params.accessToken,
      params.refreshToken,
      params.expiresAtIso,
      nowIso,
      params.id
    );
  } else {
    await prisma.$executeRawUnsafe(
      `UPDATE "EmailAccount" SET "oauthAccessToken" = ?, "oauthTokenExpiresAt" = ?, "updatedAt" = ? WHERE "id" = ?`,
      params.accessToken,
      params.expiresAtIso,
      nowIso,
      params.id
    );
  }
}

export async function setDefaultEmailAccount(id: string): Promise<EmailAccountRecord | null> {
  await ensureEmailAccountTable();
  const target = await getEmailAccountById(id);
  if (!target) return null;

  await prisma.$executeRawUnsafe(`UPDATE "EmailAccount" SET "isDefault" = 0`);
  await prisma.$executeRawUnsafe(
    `UPDATE "EmailAccount" SET "isDefault" = 1, "updatedAt" = ? WHERE "id" = ?`,
    new Date().toISOString(),
    id
  );

  const updated = (await getEmailAccountById(id))!;
  await syncAccountToAppSettings(updated);
  return updated;
}

export async function markEmailAccountVerification(params: {
  id: string;
  verified: boolean;
  error?: string | null;
}): Promise<EmailAccountRecord | null> {
  await ensureEmailAccountTable();
  const nowIso = new Date().toISOString();
  await prisma.$executeRawUnsafe(
    `UPDATE "EmailAccount" SET "isVerified" = ?, "lastVerifiedAt" = ?, "lastError" = ?, "updatedAt" = ? WHERE "id" = ?`,
    params.verified ? 1 : 0,
    params.verified ? nowIso : null,
    params.error ?? null,
    nowIso,
    params.id
  );
  return getEmailAccountById(params.id);
}

export async function deleteEmailAccount(id: string): Promise<boolean> {
  await ensureEmailAccountTable();
  const target = await getEmailAccountById(id);
  if (!target) return false;

  await prisma.$executeRawUnsafe(`DELETE FROM "EmailAccount" WHERE "id" = ?`, id);

  if (target.isDefault) {
    const remaining = await listEmailAccounts();
    if (remaining[0]) {
      await setDefaultEmailAccount(remaining[0].id);
    }
  }
  return true;
}
