import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteLeadContactMeta,
  getLeadContactMetaMap,
  saveLeadContactMeta,
} from "@/lib/contact-name";
import { verifyEmailMxDeliverability } from "@/lib/deliverability";
import { deleteEmailTrackingForLead, getLeadTrackingSummaryMap } from "@/lib/email-tracking";
import { cleanScrapedBusinessName, computeGoldLeadScore } from "@/lib/lead-quality";
import { serializeLead } from "@/lib/lead-serializer";
import { getDefaultEmailAccount } from "@/lib/mail-accounts";
import { normalizeCountryCode, normalizeOfferTrack } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings, getIntegrationStatus } from "@/lib/settings";
import type { WebsiteStatus } from "@/lib/types";
import { buildNoWebsitePainPointAudit } from "@/lib/website-audit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const createLeadSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required").max(160),
  category: z.string().trim().min(1).max(100).default("Local Business"),
  city: z.string().trim().min(1).max(100).default("Austin, TX"),
  extractedEmail: z.string().trim().email().optional().or(z.literal("")),
  contactName: z.string().trim().max(120).optional().default(""),
  contactTitle: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().max(60).optional().default(""),
  existingWebsite: z.string().trim().max(260).optional().default(""),
  linkedinUrl: z.string().trim().max(300).optional().default(""),
  offerType: z.enum(["website", "erp_system", "ai_automation", "client_portal"]).default("website"),
  targetCountry: z.enum(["us", "ca", "gb", "au", "ae"]).default("us"),
  dealValue: z.coerce.number().int().min(0).max(5000000).optional().default(0),
  privateNotes: z.string().trim().max(2000).optional().default(""),
});

function buildSlug(name: string, city: string): string {
  const base = `${name}-${city}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  return `${base || "lead"}-${crypto.randomBytes(3).toString("hex")}`;
}

export async function GET() {
  try {
    // Omit generatedHtml, heroImageBase64, secondaryImageBase64, pitchAudioBase64 from list queries so /api/leads NEVER hits Vercel's 4.5 MB limit!
    const [
      leads,
      builtIds,
      heroImageIds,
      secondaryImageIds,
      pitchAudioIds,
      settings,
      activeMailbox,
      contactMetaMap,
      trackingMap,
    ] = await Promise.all([
      prisma.lead.findMany({
        select: {
          id: true,
          slug: true,
          businessName: true,
          category: true,
          city: true,
          address: true,
          phone: true,
          rating: true,
          reviewCount: true,
          reviewsSummary: true,
          existingWebsite: true,
          extractedEmail: true,
          emailSource: true,
          businessDescription: true,
          scrapedPageTitle: true,
          scrapedMetaDescription: true,
          websiteStatus: true,
          pipelineStage: true,
          aiAuditSummary: true,
          demoUrl: true,
          vercelDeploymentId: true,
          vercelStatus: true,
          emailStatus: true,
          replied: true,
          sequenceStep: true,
          sequencePaused: true,
          bouncedAt: true,
          unsubscribedAt: true,
          websitePainPoints: true,
          draftReplySubject: true,
          draftReplyBody: true,
          proposalJson: true,
          followUpDueAt: true,
          followUpSentAt: true,
          meetingBookedAt: true,
          meetingNotes: true,
          offerType: true,
          targetCountry: true,
          dealValue: true,
          dealStage: true,
          privateNotes: true,
          sourceProvider: true,
          leadScore: true,
          mxValid: true,
          facebookUrl: true,
          instagramUrl: true,
          demoQaJson: true,
          brandDnaJson: true,
          pitchScript: true,
          createdAt: true,
          updatedAt: true,
          emails: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.lead
        .findMany({
          where: {
            AND: [{ generatedHtml: { not: null } }, { generatedHtml: { not: "" } }],
          },
          select: { id: true },
        })
        .catch(() => []),
      prisma.lead
        .findMany({
          where: {
            AND: [{ heroImageBase64: { not: null } }, { heroImageBase64: { not: "" } }],
          },
          select: { id: true },
        })
        .catch(() => []),
      prisma.lead
        .findMany({
          where: {
            AND: [{ secondaryImageBase64: { not: null } }, { secondaryImageBase64: { not: "" } }],
          },
          select: { id: true },
        })
        .catch(() => []),
      prisma.lead
        .findMany({
          where: {
            AND: [{ pitchAudioBase64: { not: null } }, { pitchAudioBase64: { not: "" } }],
          },
          select: { id: true },
        })
        .catch(() => []),
      getEffectiveSettings(),
      getDefaultEmailAccount(),
      getLeadContactMetaMap().catch(() => new Map()),
      getLeadTrackingSummaryMap().catch(() => new Map()),
    ]);

    const builtIdSet = new Set(builtIds.map((r) => r.id));
    const heroImageIdSet = new Set(heroImageIds.map((r) => r.id));
    const secondaryImageIdSet = new Set(secondaryImageIds.map((r) => r.id));
    const pitchAudioIdSet = new Set(pitchAudioIds.map((r) => r.id));

    const serialized = leads.map((lead) => {
      const dto = serializeLead(lead, {
        includeHtml: false,
        hasGeneratedHtml: builtIdSet.has(lead.id),
        hasHeroImage: heroImageIdSet.has(lead.id),
        hasSecondaryImage: secondaryImageIdSet.has(lead.id),
        hasPitchAudio: pitchAudioIdSet.has(lead.id),
      });
      const meta = contactMetaMap.get(lead.id);
      if (meta) {
        dto.contactName = meta.contactName || null;
        dto.contactTitle = meta.contactTitle || null;
        dto.linkedinUrl = meta.linkedinUrl || null;
      }
      const track = trackingMap.get(lead.id);
      dto.openCount = track?.openCount ?? 0;
      dto.lastOpenedAt = track?.lastOpenedAt ?? null;
      dto.clickCount = track?.clickCount ?? 0;
      dto.lastClickedAt = track?.lastClickedAt ?? null;
      return dto;
    });

    const now = Date.now();
    const dueFollowUps = serialized.filter(
      (l) =>
        (l.emailStatus === "EMAILED" || l.emailStatus === "FOLLOW_UP_SENT") &&
        !l.replied &&
        !l.sequencePaused &&
        !l.bouncedAt &&
        !l.unsubscribedAt &&
        l.sequenceStep < 4 &&
        l.followUpDueAt !== null &&
        new Date(l.followUpDueAt).getTime() <= now
    ).length;

    return NextResponse.json({
      leads: serialized,
      integrations: getIntegrationStatus(settings, activeMailbox),
      agencyName: settings.agencyName,
      calendarBookingLink: settings.calendarBookingLink,
      dueFollowUps,
      sendDelaySeconds: settings.sendDelaySeconds,
      enableMailboxRotation: settings.enableMailboxRotation,
      plainTextColdMode: settings.plainTextColdMode,
      demoHostingMode: settings.demoHostingMode,
      defaultOfferType: settings.defaultOfferType,
      defaultCountry: settings.defaultCountry,
    });
  } catch (err) {
    console.error("GET /api/leads error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load leads" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createLeadSchema.safeParse(body);
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0];
      return NextResponse.json(
        { error: firstErr || "Invalid lead payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const rawWeb = d.existingWebsite.trim();
    const normalizedWeb = rawWeb
      ? /^https?:\/\//i.test(rawWeb)
        ? rawWeb
        : `https://${rawWeb}`
      : null;
    const websiteStatus: WebsiteStatus = normalizedWeb ? "NEEDS_REDESIGN" : "NO_WEBSITE";
    const cleanEmail = d.extractedEmail?.trim().toLowerCase() || null;
    const cleanedName = cleanScrapedBusinessName({
      rawName: d.businessName,
      existingWebsite: normalizedWeb,
      extractedEmail: cleanEmail,
      fallbackCategory: d.category,
    });

    const painPoints = buildNoWebsitePainPointAudit({
      businessName: cleanedName,
      city: d.city,
      rating: 0,
      reviewCount: 0,
      websiteStatus,
    });

    let mxValid: boolean | null = null;
    if (cleanEmail) {
      const mx = await verifyEmailMxDeliverability(cleanEmail).catch(() => null);
      if (mx) mxValid = mx.valid;
    }
    const leadScore = computeGoldLeadScore({
      businessName: cleanedName,
      extractedEmail: cleanEmail,
      mxValid,
      phone: d.phone || null,
      existingWebsite: normalizedWeb,
      websiteStatus,
      rating: 0,
      reviewCount: 0,
      websitePainPoints: painPoints,
      contactName: d.contactName || null,
    });

    const created = await prisma.lead.create({
      data: {
        slug: buildSlug(cleanedName, d.city),
        businessName: cleanedName,
        category: d.category,
        city: d.city,
        phone: d.phone || null,
        existingWebsite: normalizedWeb,
        extractedEmail: cleanEmail,
        emailSource: cleanEmail ? "manual" : null,
        websiteStatus,
        websitePainPoints: JSON.stringify(painPoints),
        offerType: normalizeOfferTrack(d.offerType),
        targetCountry: normalizeCountryCode(d.targetCountry),
        dealValue: d.dealValue,
        privateNotes: d.privateNotes || null,
        pipelineStage: 2,
        emailStatus: "NOT_SENT",
        sourceProvider: "manual",
        leadScore,
        mxValid,
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    if (d.contactName || d.contactTitle || d.linkedinUrl) {
      await saveLeadContactMeta({
        leadId: created.id,
        contactName: d.contactName || null,
        contactTitle: d.contactTitle || null,
        linkedinUrl: d.linkedinUrl || null,
      }).catch(() => {});
    }

    const dto = serializeLead(created);
    dto.contactName = d.contactName || null;
    dto.contactTitle = d.contactTitle || null;
    dto.linkedinUrl = d.linkedinUrl || null;
    dto.openCount = 0;
    dto.clickCount = 0;

    emitRealtimeEvent({ type: "lead:created", lead: dto });
    emitActivityLog({
      stage: 1,
      level: "success",
      leadId: dto.id,
      message: `Added lead manually: ${dto.businessName} (${dto.city}).`,
    });

    return NextResponse.json({ success: true, lead: dto }, { status: 201 });
  } catch (err) {
    console.error("POST /api/leads error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create lead" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    const idsParam = req.nextUrl.searchParams.get("ids");

    if (idsParam) {
      const ids = idsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (ids.length === 0) {
        return NextResponse.json({ error: "No lead IDs provided" }, { status: 400 });
      }
      const { count } = await prisma.lead.deleteMany({ where: { id: { in: ids } } });
      await Promise.all([deleteLeadContactMeta(ids), deleteEmailTrackingForLead(ids)]);
      for (const delId of ids) {
        emitRealtimeEvent({ type: "lead:deleted", leadId: delId });
      }
      return NextResponse.json({ success: true, deletedCount: count, deletedIds: ids });
    }

    if (id) {
      await prisma.lead.delete({ where: { id } });
      await Promise.all([deleteLeadContactMeta(id), deleteEmailTrackingForLead(id)]);
      emitRealtimeEvent({ type: "lead:deleted", leadId: id });
      return NextResponse.json({ success: true, deletedId: id });
    }

    const { count } = await prisma.lead.deleteMany({});
    await Promise.all([deleteLeadContactMeta(), deleteEmailTrackingForLead()]);
    emitRealtimeEvent({ type: "leads:cleared" });
    return NextResponse.json({ success: true, deletedCount: count });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2025") {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    console.error("DELETE /api/leads error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete leads" },
      { status: 500 }
    );
  }
}
