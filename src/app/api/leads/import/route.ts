import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { normalizeBusinessCityKey, normalizeWebsiteDomain } from "@/lib/dedup";
import { normalizeCountryCode, normalizeOfferTrack } from "@/lib/offer-country";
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
  sequenceStep: z.number().int().min(0).max(4).optional().default(0),
  sequencePaused: z.boolean().optional().default(false),
  bouncedAt: z.string().nullable().optional(),
  unsubscribedAt: z.string().nullable().optional(),
  websitePainPoints: z.unknown().optional(),
  draftReplySubject: z.string().nullable().optional(),
  draftReplyBody: z.string().nullable().optional(),
  proposal: z.unknown().optional(),
  offerType: z.string().optional().default("website"),
  targetCountry: z.string().optional().default("us"),
  dealValue: z.number().int().min(0).optional().default(0),
  dealStage: z.string().optional().default(""),
  privateNotes: z.string().nullable().optional(),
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

function parseSafeDate(raw?: string | null, fallback: Date | null = null): Date | null {
  if (!raw) return fallback;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? fallback : d;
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
        sequenceStep: lead.sequenceStep ?? 0,
        sequencePaused: Boolean(lead.sequencePaused),
        bouncedAt: parseSafeDate(lead.bouncedAt),
        unsubscribedAt: parseSafeDate(lead.unsubscribedAt),
        websitePainPoints: lead.websitePainPoints ? JSON.stringify(lead.websitePainPoints) : null,
        draftReplySubject: lead.draftReplySubject ?? null,
        draftReplyBody: lead.draftReplyBody ?? null,
        proposalJson: lead.proposal ? JSON.stringify(lead.proposal) : null,
        offerType: normalizeOfferTrack(lead.offerType),
        targetCountry: normalizeCountryCode(lead.targetCountry),
        dealValue: lead.dealValue ?? 0,
        dealStage: lead.dealStage ?? "",
        privateNotes: lead.privateNotes ?? null,
        followUpDueAt: parseSafeDate(lead.followUpDueAt),
        followUpSentAt: parseSafeDate(lead.followUpSentAt),
        meetingBookedAt: parseSafeDate(lead.meetingBookedAt),
        meetingNotes: lead.meetingNotes ?? null,
        sourceProvider: lead.sourceProvider || "openstreetmap",
        createdAt: parseSafeDate(lead.createdAt, new Date()) ?? new Date(),
      };

      const existingBySlug = await prisma.lead.findUnique({
        where: { slug: lead.slug },
        select: { id: true },
      });
      const existingById = existingBySlug
        ? null
        : await prisma.lead.findUnique({ where: { id: lead.id }, select: { id: true } });

      const targetLeadId = existingBySlug ? existingBySlug.id : existingById ? crypto.randomBytes(12).toString("hex") : lead.id;

      if (existingBySlug) {
        await prisma.lead.update({
          where: { id: existingBySlug.id },
          data: leadData,
        });
      } else {
        await prisma.lead.create({
          data: { id: targetLeadId, ...leadData },
        });
      }
      leadsImported++;

      for (const em of lead.emails) {
        const existingThread = await prisma.emailThread
          .findUnique({ where: { id: em.id }, select: { leadId: true } })
          .catch(() => null);
        const safeThreadId =
          existingThread && existingThread.leadId !== targetLeadId
            ? `imp_${crypto.randomBytes(8).toString("hex")}`
            : em.id;

        await prisma.emailThread.upsert({
          where: { id: safeThreadId },
          create: {
            id: safeThreadId,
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
            createdAt: parseSafeDate(em.createdAt, new Date()) ?? new Date(),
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
              businessKey: normalizeBusinessCityKey(lead.businessName, lead.city),
              websiteDomain: normalizeWebsiteDomain(lead.existingWebsite),
              sentAt: parseSafeDate(em.createdAt, new Date()) ?? new Date(),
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
            businessKey: normalizeBusinessCityKey(lead.businessName, lead.city),
            websiteDomain: normalizeWebsiteDomain(lead.existingWebsite),
            sentAt: parseSafeDate(lead.updatedAt, new Date()) ?? new Date(),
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
