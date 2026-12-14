import crypto from "node:crypto";
import type { EmailAccount } from "@prisma/client";
import type { MailProviderId } from "./mail-providers";
import { prisma } from "./prisma";
import { saveSettingsToDbAndEnv } from "./settings";
import { buildPlainTextSignature, type SignatureConfig } from "./signature";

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
  dailyLimit: number;
  sentToday: number;
  sentTodayDate: string;
  rotationEnabled: boolean;
  warmupEnabled: boolean;
  warmupStartedAt: string | null;
  totalSentAllTime: number;
  totalBounced: number;
  autoPausedReason: string | null;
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
  dailyLimit?: number;
  rotationEnabled?: boolean;
  warmupEnabled?: boolean;
}

export async function ensureEmailAccountTable(): Promise<void> {
  // Managed natively by Prisma schema on PostgreSQL
}

function mapModel(r: EmailAccount): EmailAccountRecord {
  const inferredAuth: MailAuthType =
    r.authType === "oauth2" || r.authType === "resend" || r.authType === "smtp"
      ? r.authType
      : r.provider === "resend"
        ? "resend"
        : "smtp";

  const todayUtc = new Date().toISOString().slice(0, 10);
  const sentTodayEffective = r.sentTodayDate === todayUtc ? r.sentToday : 0;

  return {
    id: r.id,
    label: r.label,
    provider: r.provider as MailProviderId,
    authType: inferredAuth,
    displayName: r.displayName,
    email: r.email,
    replyTo: r.replyTo ?? "",
    smtpHost: r.smtpHost ?? "",
    smtpPort: r.smtpPort || 465,
    smtpSecure: r.smtpSecure,
    smtpUser: r.smtpUser ?? "",
    smtpPass: r.smtpPass ?? "",
    resendApiKey: r.resendApiKey ?? "",
    oauthAccessToken: r.oauthAccessToken ?? "",
    oauthRefreshToken: r.oauthRefreshToken ?? "",
    oauthTokenExpiresAt: r.oauthTokenExpiresAt ? r.oauthTokenExpiresAt.toISOString() : null,
    oauthScope: r.oauthScope ?? "",
    sigFullName: r.sigFullName ?? "",
    sigTitle: r.sigTitle ?? "",
    sigCompany: r.sigCompany ?? "",
    sigPhone: r.sigPhone ?? "",
    sigWebsite: r.sigWebsite ?? "",
    sigLinkedin: r.sigLinkedin ?? "",
    sigCustomNote: r.sigCustomNote ?? "",
    sigIncludeHtml: r.sigIncludeHtml,
    isDefault: r.isDefault,
    isVerified: r.isVerified,
    dailyLimit: Math.max(1, r.dailyLimit || 40),
    sentToday: sentTodayEffective,
    sentTodayDate: r.sentTodayDate ?? "",
    rotationEnabled: r.rotationEnabled !== false,
    warmupEnabled: Boolean(r.warmupEnabled),
    warmupStartedAt: r.warmupStartedAt ? r.warmupStartedAt.toISOString() : null,
    totalSentAllTime: Math.max(0, r.totalSentAllTime ?? 0),
    totalBounced: Math.max(0, r.totalBounced ?? 0),
    autoPausedReason: r.autoPausedReason ?? null,
    lastVerifiedAt: r.lastVerifiedAt ? r.lastVerifiedAt.toISOString() : null,
    lastError: r.lastError ?? null,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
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
  const rows = await prisma.emailAccount.findMany({
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return rows.map(mapModel);
}

export async function getEmailAccountById(id: string): Promise<EmailAccountRecord | null> {
  const row = await prisma.emailAccount.findUnique({ where: { id } });
  return row ? mapModel(row) : null;
}

export async function getDefaultEmailAccount(): Promise<EmailAccountRecord | null> {
  const row = await prisma.emailAccount.findFirst({
    orderBy: [{ isDefault: "desc" }, { isVerified: "desc" }, { updatedAt: "desc" }],
  });
  return row ? mapModel(row) : null;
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
  const existingAccounts = await listEmailAccounts();
  const existing = input.id ? await getEmailAccountById(input.id) : null;
  const shouldBeDefault =
    input.isDefault === true || existingAccounts.length === 0 || Boolean(existing?.isDefault);

  const authType: MailAuthType =
    existing?.authType === "oauth2" && !input.smtpPass?.trim() && !input.resendApiKey?.trim()
      ? "oauth2"
      : input.authType ?? (input.provider === "resend" ? "resend" : "smtp");

  const smtpPort = Number(input.smtpPort) || (input.provider === "resend" ? 443 : 465);
  const smtpSecure = input.smtpSecure ?? smtpPort === 465;
  const smtpUser = authType === "smtp" ? input.smtpUser?.trim() || input.email.trim() : "";

  if (existing) {
    const nextPass =
      input.smtpPass && input.smtpPass.trim().length > 0 ? input.smtpPass.trim() : existing.smtpPass;
    const nextResend =
      input.resendApiKey && input.resendApiKey.trim().length > 0
        ? input.resendApiKey.trim()
        : existing.resendApiKey;

    const updatedRow = await prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.emailAccount.updateMany({ data: { isDefault: false } });
      }
      return tx.emailAccount.update({
        where: { id: existing.id },
        data: {
          label: input.label.trim(),
          provider: input.provider,
          authType,
          displayName: input.displayName.trim(),
          email: input.email.trim(),
          replyTo: input.replyTo?.trim() ?? "",
          smtpHost: input.smtpHost?.trim() ?? "",
          smtpPort,
          smtpSecure,
          smtpUser,
          smtpPass: nextPass,
          resendApiKey: nextResend,
          sigFullName: input.sigFullName?.trim() ?? "",
          sigTitle: input.sigTitle?.trim() ?? "",
          sigCompany: input.sigCompany?.trim() ?? "",
          sigPhone: input.sigPhone?.trim() ?? "",
          sigWebsite: input.sigWebsite?.trim() ?? "",
          sigLinkedin: input.sigLinkedin?.trim() ?? "",
          sigCustomNote: input.sigCustomNote?.trim() ?? "",
          sigIncludeHtml: input.sigIncludeHtml !== false,
          isDefault: shouldBeDefault,
          ...(input.dailyLimit !== undefined
            ? { dailyLimit: Math.max(1, Math.min(500, Math.round(input.dailyLimit))) }
            : {}),
          ...(input.rotationEnabled !== undefined
            ? { rotationEnabled: Boolean(input.rotationEnabled) }
            : {}),
          ...(input.warmupEnabled !== undefined
            ? {
                warmupEnabled: Boolean(input.warmupEnabled),
                ...(input.warmupEnabled && !existing.warmupStartedAt
                  ? { warmupStartedAt: new Date() }
                  : {}),
              }
            : {}),
        },
      });
    });

    const updated = mapModel(updatedRow);
    if (updated.isDefault) {
      await syncAccountToAppSettings(updated);
    }
    return updated;
  }

  const id = `mail_${crypto.randomBytes(8).toString("hex")}`;
  const createdRow = await prisma.$transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx.emailAccount.updateMany({ data: { isDefault: false } });
    }
    return tx.emailAccount.create({
      data: {
        id,
        label: input.label.trim(),
        provider: input.provider,
        authType,
        displayName: input.displayName.trim(),
        email: input.email.trim(),
        replyTo: input.replyTo?.trim() ?? "",
        smtpHost: input.smtpHost?.trim() ?? "",
        smtpPort,
        smtpSecure,
        smtpUser,
        smtpPass: input.smtpPass?.trim() ?? "",
        resendApiKey: input.resendApiKey?.trim() ?? "",
        sigFullName: input.sigFullName?.trim() ?? "",
        sigTitle: input.sigTitle?.trim() ?? "",
        sigCompany: input.sigCompany?.trim() ?? "",
        sigPhone: input.sigPhone?.trim() ?? "",
        sigWebsite: input.sigWebsite?.trim() ?? "",
        sigLinkedin: input.sigLinkedin?.trim() ?? "",
        sigCustomNote: input.sigCustomNote?.trim() ?? "",
        sigIncludeHtml: input.sigIncludeHtml !== false,
        isDefault: shouldBeDefault,
        isVerified: false,
        dailyLimit: Math.max(1, Math.min(500, Math.round(input.dailyLimit ?? 40))),
        rotationEnabled: input.rotationEnabled !== false,
        warmupEnabled: Boolean(input.warmupEnabled),
        warmupStartedAt: input.warmupEnabled ? new Date() : null,
      },
    });
  });

  const created = mapModel(createdRow);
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
  const now = new Date();
  const existingRow = await prisma.emailAccount.findFirst({
    where: {
      provider: params.provider,
      email: { equals: params.email, mode: "insensitive" },
    },
  });

  await prisma.emailAccount.updateMany({ data: { isDefault: false } });

  const providerLabelMap = {
    gmail: "Google Gmail",
    outlook: "Microsoft Outlook",
    yahoo: "Yahoo Mail",
  };

  if (existingRow) {
    const refreshToKeep = params.refreshToken || existingRow.oauthRefreshToken || "";
    const updatedRow = await prisma.emailAccount.update({
      where: { id: existingRow.id },
      data: {
        authType: "oauth2",
        displayName: params.displayName || existingRow.displayName,
        oauthAccessToken: params.accessToken,
        oauthRefreshToken: refreshToKeep,
        oauthTokenExpiresAt: new Date(params.expiresAtIso),
        oauthScope: params.scope,
        isDefault: true,
        isVerified: true,
        lastVerifiedAt: now,
        lastError: null,
      },
    });
    const updated = mapModel(updatedRow);
    await syncAccountToAppSettings(updated);
    return updated;
  }

  const id = `mail_${crypto.randomBytes(8).toString("hex")}`;
  const label = `${providerLabelMap[params.provider]} (${params.email.split("@")[0]})`;
  const createdRow = await prisma.emailAccount.create({
    data: {
      id,
      label,
      provider: params.provider,
      authType: "oauth2",
      displayName: params.displayName || params.email.split("@")[0],
      email: params.email,
      replyTo: "",
      smtpHost: "",
      smtpPort: 443,
      smtpSecure: true,
      smtpUser: params.email,
      smtpPass: "",
      resendApiKey: "",
      oauthAccessToken: params.accessToken,
      oauthRefreshToken: params.refreshToken,
      oauthTokenExpiresAt: new Date(params.expiresAtIso),
      oauthScope: params.scope,
      sigFullName: params.displayName || "",
      sigTitle: "",
      sigCompany: "",
      sigPhone: "",
      sigWebsite: "",
      sigLinkedin: "",
      sigCustomNote: "",
      sigIncludeHtml: true,
      isDefault: true,
      isVerified: true,
      lastVerifiedAt: now,
    },
  });

  const created = mapModel(createdRow);
  await syncAccountToAppSettings(created);
  return created;
}

export async function updateOAuthTokens(params: {
  id: string;
  accessToken: string;
  refreshToken?: string;
  expiresAtIso: string;
}): Promise<void> {
  await prisma.emailAccount.update({
    where: { id: params.id },
    data: {
      oauthAccessToken: params.accessToken,
      ...(params.refreshToken ? { oauthRefreshToken: params.refreshToken } : {}),
      oauthTokenExpiresAt: new Date(params.expiresAtIso),
    },
  });
}

export async function setDefaultEmailAccount(id: string): Promise<EmailAccountRecord | null> {
  const target = await getEmailAccountById(id);
  if (!target) return null;

  const updatedRow = await prisma.$transaction(async (tx) => {
    await tx.emailAccount.updateMany({ data: { isDefault: false } });
    return tx.emailAccount.update({
      where: { id },
      data: { isDefault: true },
    });
  });

  const updated = mapModel(updatedRow);
  await syncAccountToAppSettings(updated);
  return updated;
}

export async function markEmailAccountVerification(params: {
  id: string;
  verified: boolean;
  error?: string | null;
}): Promise<EmailAccountRecord | null> {
  const updatedRow = await prisma.emailAccount
    .update({
      where: { id: params.id },
      data: {
        isVerified: params.verified,
        lastVerifiedAt: params.verified ? new Date() : null,
        lastError: params.error ?? null,
      },
    })
    .catch(() => null);
  return updatedRow ? mapModel(updatedRow) : null;
}

export async function resumeAutoPausedMailbox(id: string): Promise<EmailAccountRecord | null> {
  const updatedRow = await prisma.emailAccount
    .update({
      where: { id },
      data: {
        autoPausedReason: null,
        lastError: null,
      },
    })
    .catch(() => null);
  return updatedRow ? mapModel(updatedRow) : null;
}

export async function setMailboxWarmup(
  id: string,
  enabled: boolean
): Promise<EmailAccountRecord | null> {
  const existing = await getEmailAccountById(id);
  if (!existing) return null;
  const updatedRow = await prisma.emailAccount
    .update({
      where: { id },
      data: {
        warmupEnabled: enabled,
        ...(enabled && !existing.warmupStartedAt ? { warmupStartedAt: new Date() } : {}),
      },
    })
    .catch(() => null);
  return updatedRow ? mapModel(updatedRow) : null;
}

export async function deleteEmailAccount(id: string): Promise<boolean> {
  const target = await getEmailAccountById(id);
  if (!target) return false;

  await prisma.emailAccount.delete({ where: { id } });

  const remaining = await listEmailAccounts();
  if (remaining[0]) {
    if (target.isDefault) {
      await setDefaultEmailAccount(remaining[0].id);
    }
  } else {
    // Clear synced fallback credentials in AppSettings so a deleted last mailbox can never keep sending!
    await prisma.appSettings
      .update({
        where: { id: "default" },
        data: {
          smtpHost: "",
          smtpUser: "",
          smtpPass: "",
          resendApiKey: "",
          fromEmail: "",
        },
      })
      .catch(() => {});
    process.env.SMTP_HOST = "";
    process.env.SMTP_USER = "";
    process.env.SMTP_PASS = "";
    process.env.RESEND_API_KEY = "";
    process.env.FROM_EMAIL = "";
  }
  return true;
}
