import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError, generateColdOutreachEmail } from "@/lib/ai-builder";
import { getLeadContactMetaById, saveLeadContactName } from "@/lib/contact-name";
import { hasEmailAlreadyBeenSent, recordContactedEmail } from "@/lib/dedup";
import { verifyEmailMxDeliverability } from "@/lib/deliverability";
import { sendTransactionalEmail } from "@/lib/email-sender";
import { createEmailTrackingRecord, getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { normalizeOfferTrack, resolveLeadCountry } from "@/lib/offer-country";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { enrichFromWebsiteUrl } from "@/lib/scraper";
import { getEffectiveSettings } from "@/lib/settings";
import { getLeadLocalTimeInfo } from "@/lib/timezone";
import {
  safeJsonParse,
  type AiWebsiteAudit,
  type ReviewSnippet,
  type WebsitePainPointAudit,
  type WebsiteStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const outreachSchema = z.object({
  leadId: z.string().min(1),
  customEmail: z.string().email().optional(),
  respectBusinessHours: z.boolean().optional(),
  subjectOverride: z.string().trim().min(1).max(240).optional(),
  bodyOverride: z.string().trim().min(1).max(8000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = outreachSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "leadId is required", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.findUnique({ where: { id: parsed.data.leadId } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const recipient = parsed.data.customEmail || lead.extractedEmail;
    if (!recipient) {
      return NextResponse.json(
        {
          error:
            "No real email address was found on this business's site. Open Inspect to enter a verified contact email first.",
        },
        { status: 400 }
      );
    }

    if (!lead.demoUrl) {
      return NextResponse.json(
        {
          error:
            "Publish the live demo preview first before sending cold outreach so the prospect receives a working live URL.",
        },
        { status: 400 }
      );
    }
    if (lead.unsubscribedAt || lead.emailStatus === "UNSUBSCRIBED") {
      return NextResponse.json(
        { error: "This prospect opted out / unsubscribed. Outreach is blocked." },
        { status: 409 }
      );
    }

    const alreadySent = await hasEmailAlreadyBeenSent(recipient);
    if (alreadySent) {
      emitActivityLog({
        stage: 6,
        level: "warning",
        leadId: lead.id,
        message: `Blocked duplicate outreach to ${recipient} (already emailed previously).`,
      });
      return NextResponse.json(
        {
          error: `Duplicate email blocked: ${recipient} has already been emailed previously.`,
        },
        { status: 409 }
      );
    }

    // Free live MX/A bounce pre-check before burning AI tokens or harming domain reputation
    const mxCheck = await verifyEmailMxDeliverability(recipient);
    if (!mxCheck.valid) {
      emitActivityLog({
        stage: 6,
        level: "warning",
        leadId: lead.id,
        message: `Bounce protection blocked ${recipient}: ${mxCheck.reason}`,
      });
      return NextResponse.json(
        { error: mxCheck.reason || `Domain for ${recipient} cannot receive emails (would bounce).` },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();

    // Respect client's local business hours (Mon–Fri 8:30 AM – 5:30 PM) during Autopilot when enabled
    if (parsed.data.respectBusinessHours && settings.sendInBusinessHoursOnly) {
      const localInfo = getLeadLocalTimeInfo(lead.city, lead.targetCountry);
      if (!localInfo.isPrimeBusinessHours) {
        emitActivityLog({
          stage: 6,
          level: "info",
          leadId: lead.id,
          message: `Paused outreach for ${lead.businessName}: client local time is ${localInfo.dayShort} ${localInfo.formattedTime} (${localInfo.statusLabel}).`,
        });
        return NextResponse.json(
          {
            deferred: true,
            error: `Client local time is ${localInfo.dayShort} ${localInfo.formattedTime} (${localInfo.statusLabel}). Waiting for 8:30 AM – 5:30 PM local window.`,
          },
          { status: 409 }
        );
      }
    }
    emitRealtimeEvent({ type: "stage", stage: 6, label: "Outreach Email" });
    emitActivityLog({
      stage: 6,
      level: "info",
      leadId: lead.id,
      message: `Drafting & sending live personalized cold email to ${recipient}...`,
    });

    const audit = safeJsonParse<AiWebsiteAudit | null>(lead.aiAuditSummary, null);
    const reviews = safeJsonParse<ReviewSnippet[]>(lead.reviewsSummary, []);
    let painPoints = safeJsonParse<WebsitePainPointAudit | null>(lead.websitePainPoints, null);

    const contactMeta = await getLeadContactMetaById(lead.id).catch(() => null);
    let contactName: string | null = contactMeta?.contactName ?? null;
    if ((!contactName || !painPoints) && lead.existingWebsite) {
      const liveEnrich = await enrichFromWebsiteUrl(lead.existingWebsite, {
        businessName: lead.businessName,
        rating: lead.rating,
        reviewCount: lead.reviewCount,
      }).catch(() => null);
      if (!contactName && liveEnrich?.contactName) {
        contactName = liveEnrich.contactName;
        await saveLeadContactName(lead.id, contactName).catch(() => {});
      }
      if (!painPoints && liveEnrich?.websitePainPoints) {
        painPoints = liveEnrich.websitePainPoints;
      }
    }

    const draft =
      parsed.data.subjectOverride && parsed.data.bodyOverride
        ? {
            subject: parsed.data.subjectOverride,
            body: parsed.data.bodyOverride,
          }
        : await generateColdOutreachEmail({
            lead: {
              businessName: lead.businessName,
              category: lead.category,
              city: lead.city,
              address: lead.address,
              phone: lead.phone,
              rating: lead.rating,
              reviewCount: lead.reviewCount,
              reviewsSummary: reviews,
              existingWebsite: lead.existingWebsite,
              extractedEmail: recipient,
              contactName,
              businessDescription: lead.businessDescription,
              scrapedPageTitle: lead.scrapedPageTitle,
              scrapedMetaDescription: lead.scrapedMetaDescription,
              websitePainPoints: painPoints,
              websiteStatus: (lead.websiteStatus === "NEEDS_REDESIGN"
                ? "NEEDS_REDESIGN"
                : "NO_WEBSITE") as WebsiteStatus,
              offerType: normalizeOfferTrack(lead.offerType),
              targetCountry: resolveLeadCountry(lead.targetCountry, lead.city).code,
            },
            demoUrl: lead.demoUrl,
            audit,
            settings,
          });

    const publicOrigin = resolvePublicOrigin(req);
    const usePlainText = settings.plainTextColdMode !== false;
    const trackingLinks = usePlainText
      ? null
      : await createEmailTrackingRecord({
          leadId: lead.id,
          recipient,
          targetUrl: lead.demoUrl,
          publicOrigin,
        }).catch(() => null);

    const delivery = await sendTransactionalEmail({
      to: recipient,
      subject: draft.subject,
      text: draft.body,
      settings,
      plainTextOnly: usePlainText,
      tracking:
        !usePlainText && trackingLinks
          ? {
              openPixelUrl: trackingLinks.openPixelUrl,
              clickTrackUrl: trackingLinks.clickTrackUrl,
              trackedTargetUrl: lead.demoUrl,
            }
          : undefined,
    });

    await recordContactedEmail({
      email: recipient,
      businessName: lead.businessName,
      city: lead.city,
      website: lead.existingWebsite,
    }).catch(() => {});

    // Schedule Step 2/4 follow-up for Day 3 (72 hours)
    const followUpDueAt = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

    const [, updated] = await prisma.$transaction([
      prisma.emailThread.create({
        data: {
          leadId: lead.id,
          direction: "OUTBOUND",
          messageType: "INITIAL_OUTREACH",
          sender: delivery.sender,
          recipient,
          subject: draft.subject,
          body: draft.body,
          provider: delivery.provider,
          externalMessageId: delivery.externalMessageId,
        },
      }),
      prisma.lead.update({
        where: { id: lead.id },
        data: {
          extractedEmail: recipient,
          emailStatus: "EMAILED",
          sequenceStep: 1,
          ...(painPoints && !lead.websitePainPoints
            ? { websitePainPoints: JSON.stringify(painPoints) }
            : {}),
          followUpDueAt,
          pipelineStage: Math.max(lead.pipelineStage, 6),
        },
        include: { emails: { orderBy: { createdAt: "asc" } } },
      }),
    ]);

    const tSummary = await getLeadTrackingSummary(lead.id).catch(() => null);
    const dto = serializeLead(updated, { includeHtml: false });
    dto.contactName = contactName;
    dto.contactTitle = contactMeta?.contactTitle ?? null;
    dto.linkedinUrl = contactMeta?.linkedinUrl ?? null;
    dto.openCount = tSummary?.openCount ?? 0;
    dto.lastOpenedAt = tSummary?.lastOpenedAt ?? null;
    dto.clickCount = tSummary?.clickCount ?? 0;
    dto.lastClickedAt = tSummary?.lastClickedAt ?? null;

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitRealtimeEvent({ type: "stage", stage: null });
    emitActivityLog({
      stage: 6,
      level: "success",
      leadId: dto.id,
      message: `Sent live Step 1/4 outreach email to ${recipient} via ${delivery.accountLabel || delivery.provider}. Day-3 follow-up scheduled.`,
    });

    return NextResponse.json({
      success: true,
      provider: delivery.provider,
      followUpDueAt: followUpDueAt.toISOString(),
      lead: dto,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to send outreach email";
    emitActivityLog({ stage: 6, level: "error", message: `Outreach error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
