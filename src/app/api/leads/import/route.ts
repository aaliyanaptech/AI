import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const maxDuration = 60;

const threadSchema = z.object({
  id: z.string().min(1),
  direction: z.string().default("OUTBOUND"),
  messageType: z.string().default("INITIAL_OUTREACH"),
  sender: z.string().default(""),
  recipient: z.string().default(""),
  subject: z.string().default(""),
  body: z.string().default(""),
  provider: z.string().default("resend"),
  externalMessageId: z.string().nullable().optional(),
  aiIntent: z.string().nullable().optional(),
  createdAt: z.string().optional(),
});

const leadImportSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  businessName: z.string().min(1),
  category: z.string().min(1),
  city: z.string().min(1),
  address: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  rating: z.number().optional().default(0),
  reviewCount: z.number().int().optional().default(0),
  reviewsSummary: z.unknown().optional(),
  existingWebsite: z.string().nullable().optional(),
  extractedEmail: z.string().nullable().optional(),
  emailSource: z.string().nullable().optional(),
  businessDescription: z.string().nullable().optional(),
  scrapedPageTitle: z.string().nullable().optional(),
  scrapedMetaDescription: z.string().nullable().optional(),
  websiteStatus: z.string().optional().default("NO_WEBSITE"),
  pipelineStage: z.number().int().optional().default(2),
  aiAudit: z.unknown().optional(),
  generatedHtml: z.string().nullable().optional(),
  demoUrl: z.string().nullable().optional(),
  vercelDeploymentId: z.string().nullable().optional(),
  vercelStatus: z.string().nullable().optional(),
  emailStatus: z.string().optional().default("NOT_SENT"),
  replied: z.boolean().optional().default(false),
  followUpDueAt: z.string().nullable().optional(),
  followUpSentAt: z.string().nullable().optional(),
  meetingBookedAt: z.string().nullable().optional(),
  meetingNotes: z.string().nullable().optional(),
  sourceProvider: z.string().optional().default("openstreetmap"),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
  contactName: z.string().nullable().optional(),
  contactTitle: z.string().nullable().optional(),
  linkedinUrl: z.string().nullable().optional(),
  openCount: z.number().int().optional().default(0),
  lastOpenedAt: z.string().nullable().optional(),
  clickCount: z.number().int().optional().default(0),
  lastClickedAt: z.string().nullable().optional(),
  emails: z.array(threadSchema).optional().default([]),
});

const payloadSchema = z.object({
  leads: z.array(leadImportSchema).min(1).max(200),
});

function normalizeDomain(url?: string | null): string {
  if (!url) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`);
    return u.hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function normalizeBusinessKey(name: string, city: string): string {
  return `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}|${city.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = payloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid leads import payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    let leadsImported = 0;
    let threadsImported = 0;
    let trackersImported = 0;
    let dedupLogged = 0;

    for (const lead of parsed.data.leads) {
      const reviewsSummaryStr =
        Array.isArray(lead.reviewsSummary) && lead.reviewsSummary.length > 0
          ? JSON.stringify(lead.reviewsSummary)
          : null;
      const aiAuditSummaryStr = lead.aiAudit ? JSON.stringify(lead.aiAudit) : null;

      const leadData = {
        slug: lead.slug,
        businessName: lead.businessName,
        category: lead.category,
        city: lead.city,
        address: lead.address ?? null,
        phone: lead.phone ?? null,
        rating: lead.rating ?? 0,
        reviewCount: lead.reviewCount ?? 0,
        reviewsSummary: reviewsSummaryStr,
        existingWebsite: lead.existingWebsite ?? null,
        extractedEmail: lead.extractedEmail ?? null,
        emailSource: lead.emailSource ?? null,
        businessDescription: lead.businessDescription ?? null,
        scrapedPageTitle: lead.scrapedPageTitle ?? null,
        scrapedMetaDescription: lead.scrapedMetaDescription ?? null,
        websiteStatus: lead.websiteStatus || "NO_WEBSITE",
        pipelineStage: lead.pipelineStage ?? 2,
        aiAuditSummary: aiAuditSummaryStr,
        generatedHtml: lead.generatedHtml ?? null,
        demoUrl: lead.demoUrl ?? null,
        vercelDeploymentId: lead.vercelDeploymentId ?? null,
        vercelStatus: lead.vercelStatus ?? null,
        emailStatus: lead.emailStatus || "NOT_SENT",
        replied: Boolean(lead.replied),
        followUpDueAt: lead.followUpDueAt ? new Date(lead.followUpDueAt) : null,
        followUpSentAt: lead.followUpSentAt ? new Date(lead.followUpSentAt) : null,
        meetingBookedAt: lead.meetingBookedAt ? new Date(lead.meetingBookedAt) : null,
        meetingNotes: lead.meetingNotes ?? null,
        sourceProvider: lead.sourceProvider || "openstreetmap",
        createdAt: lead.createdAt ? new Date(lead.createdAt) : new Date(),
      };

      const existing = await prisma.lead.findUnique({
        where: { slug: lead.slug },
        select: { id: true },
      });

      const targetLeadId = existing ? existing.id : lead.id;

      if (existing) {
        await prisma.lead.update({
          where: { id: existing.id },
          data: leadData,
        });
      } else {
        await prisma.lead.create({
          data: { id: lead.id, ...leadData },
        });
      }
      leadsImported++;

      for (const em of lead.emails) {
        await prisma.emailThread.upsert({
          where: { id: em.id },
          create: {
            id: em.id,
            leadId: targetLeadId,
            direction: em.direction || "OUTBOUND",
            messageType: em.messageType || "INITIAL_OUTREACH",
            sender: em.sender || "",
            recipient: em.recipient || "",
            subject: em.subject || "",
            body: em.body || "",
            provider: em.provider || "resend",
            externalMessageId: em.externalMessageId ?? null,
            aiIntent: em.aiIntent ?? null,
            createdAt: em.createdAt ? new Date(em.createdAt) : new Date(),
          },
          update: {
            subject: em.subject || "",
            body: em.body || "",
            aiIntent: em.aiIntent ?? null,
          },
        });
        threadsImported++;

        if (em.direction === "OUTBOUND" && em.recipient) {
          const cleanEmail = em.recipient.trim().toLowerCase();
          await prisma.contactedEmailLog.upsert({
            where: { email: cleanEmail },
            create: {
              email: cleanEmail,
              businessKey: normalizeBusinessKey(lead.businessName, lead.city),
              websiteDomain: normalizeDomain(lead.existingWebsite),
              sentAt: em.createdAt ? new Date(em.createdAt) : new Date(),
            },
            update: {},
          });
          dedupLogged++;
        }
      }

      if (lead.emailStatus !== "NOT_SENT" && lead.extractedEmail) {
        const cleanEmail = lead.extractedEmail.trim().toLowerCase();
        await prisma.contactedEmailLog.upsert({
          where: { email: cleanEmail },
          create: {
            email: cleanEmail,
            businessKey: normalizeBusinessKey(lead.businessName, lead.city),
            websiteDomain: normalizeDomain(lead.existingWebsite),
            sentAt: lead.updatedAt ? new Date(lead.updatedAt) : new Date(),
          },
          update: {},
        });
      }

      if (lead.contactName || lead.contactTitle || lead.linkedinUrl) {
        await prisma.leadContactMeta.upsert({
          where: { leadId: targetLeadId },
          create: {
            leadId: targetLeadId,
            contactName: lead.contactName || "",
            contactTitle: lead.contactTitle || "",
            linkedinUrl: lead.linkedinUrl || "",
          },
          update: {
            contactName: lead.contactName || "",
            contactTitle: lead.contactTitle || "",
            linkedinUrl: lead.linkedinUrl || "",
          },
        });
      }

      if (lead.openCount > 0 || lead.clickCount > 0) {
        const trackId = crypto
          .createHash("sha256")
          .update(`imported:${targetLeadId}`)
          .digest("hex")
          .slice(0, 24);
        await prisma.emailTracking.upsert({
          where: { id: trackId },
          create: {
            id: trackId,
            leadId: targetLeadId,
            recipient: (lead.extractedEmail || "").toLowerCase(),
            targetUrl: lead.demoUrl || "",
            sentAt: lead.createdAt ? new Date(lead.createdAt) : new Date(),
            openCount: lead.openCount,
            firstOpenAt: lead.lastOpenedAt ? new Date(lead.lastOpenedAt) : null,
            lastOpenAt: lead.lastOpenedAt ? new Date(lead.lastOpenedAt) : null,
            clickCount: lead.clickCount,
            firstClickAt: lead.lastClickedAt ? new Date(lead.lastClickedAt) : null,
            lastClickAt: lead.lastClickedAt ? new Date(lead.lastClickedAt) : null,
            lastUserAgent: "migrated-from-railway",
          },
          update: {
            openCount: lead.openCount,
            lastOpenAt: lead.lastOpenedAt ? new Date(lead.lastOpenedAt) : null,
            clickCount: lead.clickCount,
            lastClickAt: lead.lastClickedAt ? new Date(lead.lastClickedAt) : null,
          },
        });
        trackersImported++;
      }
    }

    return NextResponse.json({
      success: true,
      leadsImported,
      threadsImported,
      trackersImported,
      dedupLogged,
    });
  } catch (err) {
    console.error("POST /api/leads/import error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to import leads" },
      { status: 500 }
    );
  }
}
