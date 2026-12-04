import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

function ensureSqliteDirectory() {
  const dbUrl = process.env.DATABASE_URL || "file:/app/prisma/dev.db";
  if (!dbUrl.startsWith("file:")) return;
  const rawPath = dbUrl.slice("file:".length).split("?")[0];
  const resolved = path.isAbsolute(rawPath)
    ? rawPath
    : path.resolve(process.cwd(), "prisma", rawPath);
  const dir = path.dirname(resolved);
  fs.mkdirSync(dir, { recursive: true });
  console.log(`[ensure-db] SQLite database ready at: ${resolved}`);
}

async function ensureColumns(prisma, tableName, columns) {
  const existing = await prisma.$queryRawUnsafe(`PRAGMA table_info("${tableName}")`);
  const names = new Set(existing.map((c) => c.name));
  for (const [col, def] of columns) {
    if (!names.has(col)) {
      await prisma.$executeRawUnsafe(`ALTER TABLE "${tableName}" ADD COLUMN "${col}" ${def}`);
      console.log(`[ensure-db] Added missing column ${tableName}.${col}`);
    }
  }
}

async function main() {
  ensureSqliteDirectory();
  const prisma = new PrismaClient();

  try {
    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "Lead" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "slug" TEXT NOT NULL,
        "businessName" TEXT NOT NULL,
        "category" TEXT NOT NULL,
        "city" TEXT NOT NULL,
        "address" TEXT,
        "phone" TEXT,
        "rating" REAL NOT NULL DEFAULT 0,
        "reviewCount" INTEGER NOT NULL DEFAULT 0,
        "reviewsSummary" TEXT,
        "existingWebsite" TEXT,
        "extractedEmail" TEXT,
        "emailSource" TEXT,
        "businessDescription" TEXT,
        "scrapedPageTitle" TEXT,
        "scrapedMetaDescription" TEXT,
        "websiteStatus" TEXT NOT NULL DEFAULT 'NO_WEBSITE',
        "pipelineStage" INTEGER NOT NULL DEFAULT 2,
        "aiAuditSummary" TEXT,
        "generatedHtml" TEXT,
        "demoUrl" TEXT,
        "vercelDeploymentId" TEXT,
        "vercelStatus" TEXT,
        "emailStatus" TEXT NOT NULL DEFAULT 'NOT_SENT',
        "replied" BOOLEAN NOT NULL DEFAULT false,
        "followUpDueAt" DATETIME,
        "followUpSentAt" DATETIME,
        "meetingBookedAt" DATETIME,
        "meetingNotes" TEXT,
        "sourceProvider" TEXT NOT NULL DEFAULT 'openstreetmap',
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "Lead_slug_key" ON "Lead"("slug")`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Lead_emailStatus_replied_followUpDueAt_idx" ON "Lead"("emailStatus", "replied", "followUpDueAt")`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Lead_pipelineStage_idx" ON "Lead"("pipelineStage")`);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "Lead_createdAt_idx" ON "Lead"("createdAt")`);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "EmailThread" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "leadId" TEXT NOT NULL,
        "direction" TEXT NOT NULL,
        "messageType" TEXT NOT NULL,
        "sender" TEXT NOT NULL,
        "recipient" TEXT NOT NULL,
        "subject" TEXT NOT NULL,
        "body" TEXT NOT NULL,
        "provider" TEXT NOT NULL,
        "externalMessageId" TEXT,
        "aiIntent" TEXT,
        "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "EmailThread_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead" ("id") ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);
    await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "EmailThread_leadId_createdAt_idx" ON "EmailThread"("leadId", "createdAt")`);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "AppSettings" (
        "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
        "serpApiKey" TEXT,
        "googlePlacesApiKey" TEXT,
        "openaiApiKey" TEXT,
        "geminiApiKey" TEXT,
        "aiProvider" TEXT NOT NULL DEFAULT 'auto',
        "vercelToken" TEXT,
        "vercelProjectId" TEXT,
        "smtpHost" TEXT,
        "smtpPort" INTEGER NOT NULL DEFAULT 587,
        "smtpUser" TEXT,
        "smtpPass" TEXT,
        "resendApiKey" TEXT,
        "fromEmail" TEXT NOT NULL DEFAULT '',
        "calendarBookingLink" TEXT NOT NULL DEFAULT '',
        "agencyName" TEXT NOT NULL DEFAULT 'LeadForge Digital',
        "senderSignature" TEXT NOT NULL DEFAULT '',
        "syncToEnvFile" BOOLEAN NOT NULL DEFAULT true,
        "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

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

    await ensureColumns(prisma, "EmailAccount", [
      ["authType", "TEXT NOT NULL DEFAULT 'smtp'"],
      ["oauthAccessToken", "TEXT"],
      ["oauthRefreshToken", "TEXT"],
      ["oauthTokenExpiresAt", "DATETIME"],
      ["oauthScope", "TEXT"],
      ["sigLinkedin", "TEXT NOT NULL DEFAULT ''"],
    ]);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "OAuthProviderConfig" (
        "provider" TEXT NOT NULL PRIMARY KEY,
        "clientId" TEXT NOT NULL DEFAULT '',
        "clientSecret" TEXT NOT NULL DEFAULT '',
        "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "ExtraAiConfig" (
        "id" TEXT NOT NULL PRIMARY KEY DEFAULT 'default',
        "groqApiKey" TEXT NOT NULL DEFAULT '',
        "openRouterApiKey" TEXT NOT NULL DEFAULT '',
        "ollamaBaseUrl" TEXT NOT NULL DEFAULT '',
        "ollamaModel" TEXT NOT NULL DEFAULT 'llama3.2',
        "serperApiKey" TEXT NOT NULL DEFAULT '',
        "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await ensureColumns(prisma, "ExtraAiConfig", [
      ["serperApiKey", "TEXT NOT NULL DEFAULT ''"],
      ["outreachStyle", "TEXT NOT NULL DEFAULT 'permission_first'"],
    ]);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "ContactedEmailLog" (
        "email" TEXT NOT NULL PRIMARY KEY,
        "businessKey" TEXT NOT NULL DEFAULT '',
        "websiteDomain" TEXT NOT NULL DEFAULT '',
        "sentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "LeadContactMeta" (
        "leadId" TEXT NOT NULL PRIMARY KEY,
        "contactName" TEXT NOT NULL DEFAULT '',
        "contactTitle" TEXT NOT NULL DEFAULT '',
        "linkedinUrl" TEXT NOT NULL DEFAULT '',
        "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await ensureColumns(prisma, "LeadContactMeta", [
      ["contactTitle", "TEXT NOT NULL DEFAULT ''"],
      ["linkedinUrl", "TEXT NOT NULL DEFAULT ''"],
    ]);

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "EmailTracking" (
        "id" TEXT NOT NULL PRIMARY KEY,
        "leadId" TEXT NOT NULL,
        "recipient" TEXT NOT NULL,
        "targetUrl" TEXT NOT NULL DEFAULT '',
        "sentAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "openCount" INTEGER NOT NULL DEFAULT 0,
        "firstOpenAt" DATETIME,
        "lastOpenAt" DATETIME,
        "clickCount" INTEGER NOT NULL DEFAULT 0,
        "firstClickAt" DATETIME,
        "lastClickAt" DATETIME,
        "lastUserAgent" TEXT NOT NULL DEFAULT ''
      )
    `);
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "EmailTracking_leadId_idx" ON "EmailTracking"("leadId")`
    );

    console.log("[ensure-db] All database tables verified safely (zero data loss).");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[ensure-db] Startup DB verification warning:", err);
  process.exit(1);
});
