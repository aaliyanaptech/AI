import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  deleteLeadContactMeta,
  getLeadContactMetaById,
  saveLeadContactMeta,
} from "@/lib/contact-name";
import { deleteEmailTrackingForLead, getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { syncLeadToSheetsWebhook } from "@/lib/sheets-sync";

const patchLeadSchema = z.object({
  businessName: z.string().trim().min(1).max(160).optional(),
  category: z.string().trim().min(1).max(100).optional(),
  city: z.string().trim().min(1).max(100).optional(),
  phone: z.string().trim().max(60).nullable().optional(),
  existingWebsite: z.string().trim().max(260).nullable().optional(),
  extractedEmail: z.string().trim().email().or(z.literal("")).nullable().optional(),
  contactName: z.string().trim().max(120).nullable().optional(),
  contactTitle: z.string().trim().max(120).nullable().optional(),
  linkedinUrl: z.string().trim().max(300).nullable().optional(),
  emailStatus: z
    .enum([
      "NOT_SENT",
      "EMAILED",
      "FOLLOW_UP_SENT",
      "REPLIED",
      "MEETING_BOOKED",
      "BOUNCED",
      "UNSUBSCRIBED",
    ])
    .optional(),
  sequencePaused: z.boolean().optional(),
  meetingNotes: z.string().max(400).optional(),
  offerType: z.enum(["website", "erp_system", "ai_automation", "client_portal"]).optional(),
  targetCountry: z.enum(["us", "ca", "gb", "au", "ae"]).optional(),
  dealValue: z.coerce.number().int().min(0).max(5000000).optional(),
  dealStage: z.enum(["", "PROPOSAL_SENT", "WON", "LOST"]).optional(),
  privateNotes: z.string().max(2000).nullable().optional(),
});

async function attachLeadEnrichment(leadId: string, dto: ReturnType<typeof serializeLead>) {
  const [meta, track] = await Promise.all([
    getLeadContactMetaById(leadId).catch(() => null),
    getLeadTrackingSummary(leadId).catch(() => null),
  ]);
  if (meta) {
    dto.contactName = meta.contactName || null;
    dto.contactTitle = meta.contactTitle || null;
    dto.linkedinUrl = meta.linkedinUrl || null;
  }
  dto.openCount = track?.openCount ?? 0;
  dto.lastOpenedAt = track?.lastOpenedAt ?? null;
  dto.clickCount = track?.clickCount ?? 0;
  dto.lastClickedAt = track?.lastClickedAt ?? null;
  return dto;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const lead = await prisma.lead.findUnique({
      where: { id },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    const dto = await attachLeadEnrichment(id, serializeLead(lead, { includeHtml: true }));
    return NextResponse.json({ lead: dto });
  } catch (err) {
    console.error("GET /api/leads/[id] error:", err);
    return NextResponse.json({ error: "Failed to fetch lead" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchLeadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid update payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const existing = await prisma.lead.findUnique({
      where: { id },
      select: { offerType: true, targetCountry: true, pipelineStage: true, meetingBookedAt: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    const pitchTrackChanged =
      (d.offerType !== undefined && d.offerType !== existing.offerType) ||
      (d.targetCountry !== undefined && d.targetCountry !== existing.targetCountry);

    const statusSideEffects: Record<string, unknown> = {};
    if (d.emailStatus === "REPLIED") {
      statusSideEffects.replied = true;
      statusSideEffects.followUpDueAt = null;
      statusSideEffects.pipelineStage = Math.max(existing.pipelineStage, 7);
    } else if (d.emailStatus === "MEETING_BOOKED") {
      statusSideEffects.replied = true;
      statusSideEffects.followUpDueAt = null;
      statusSideEffects.meetingBookedAt = existing.meetingBookedAt ?? new Date();
      statusSideEffects.pipelineStage = 8;
    } else if (d.emailStatus === "BOUNCED") {
      statusSideEffects.bouncedAt = new Date();
      statusSideEffects.sequencePaused = true;
      statusSideEffects.followUpDueAt = null;
    } else if (d.emailStatus === "UNSUBSCRIBED") {
      statusSideEffects.unsubscribedAt = new Date();
      statusSideEffects.sequencePaused = true;
      statusSideEffects.followUpDueAt = null;
    } else if (d.emailStatus === "NOT_SENT") {
      statusSideEffects.sequenceStep = 0;
      statusSideEffects.bouncedAt = null;
      statusSideEffects.unsubscribedAt = null;
      statusSideEffects.sequencePaused = false;
      statusSideEffects.followUpDueAt = null;
    }

    const normalizedWeb =
      d.existingWebsite !== undefined
        ? d.existingWebsite && d.existingWebsite.trim()
          ? /^https?:\/\//i.test(d.existingWebsite.trim())
            ? d.existingWebsite.trim()
            : `https://${d.existingWebsite.trim()}`
          : null
        : undefined;

    const cleanEmail =
      d.extractedEmail !== undefined
        ? d.extractedEmail && d.extractedEmail.trim()
          ? d.extractedEmail.trim().toLowerCase()
          : null
        : undefined;

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        ...(d.businessName ? { businessName: d.businessName } : {}),
        ...(d.category ? { category: d.category } : {}),
        ...(d.city ? { city: d.city } : {}),
        ...(d.phone !== undefined ? { phone: d.phone || null } : {}),
        ...(normalizedWeb !== undefined
          ? {
              existingWebsite: normalizedWeb,
              websiteStatus: normalizedWeb ? "NEEDS_REDESIGN" : "NO_WEBSITE",
            }
          : {}),
        ...(cleanEmail !== undefined
          ? { extractedEmail: cleanEmail, emailSource: cleanEmail ? "manual" : null }
          : {}),
        ...(d.emailStatus ? { emailStatus: d.emailStatus } : {}),
        ...(d.sequencePaused !== undefined ? { sequencePaused: d.sequencePaused } : {}),
        ...(d.meetingNotes !== undefined ? { meetingNotes: d.meetingNotes } : {}),
        ...(d.offerType ? { offerType: d.offerType } : {}),
        ...(d.targetCountry ? { targetCountry: d.targetCountry } : {}),
        ...(pitchTrackChanged ? { proposalJson: null } : {}),
        ...(d.dealValue !== undefined ? { dealValue: d.dealValue } : {}),
        ...(d.dealStage !== undefined ? { dealStage: d.dealStage } : {}),
        ...(d.privateNotes !== undefined ? { privateNotes: d.privateNotes } : {}),
        ...statusSideEffects,
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    if (
      d.contactName !== undefined ||
      d.contactTitle !== undefined ||
      d.linkedinUrl !== undefined
    ) {
      await saveLeadContactMeta({
        leadId: id,
        contactName: d.contactName,
        contactTitle: d.contactTitle,
        linkedinUrl: d.linkedinUrl,
        allowClear: true,
      }).catch(() => {});
    }

    const dto = await attachLeadEnrichment(id, serializeLead(updated, { includeHtml: false }));
    emitRealtimeEvent({ type: "lead:updated", lead: dto });

    if (d.dealStage === "WON") {
      const settings = await getEffectiveSettings().catch(() => null);
      if (settings?.sheetsWebhookUrl) {
        await syncLeadToSheetsWebhook({
          webhookUrl: settings.sheetsWebhookUrl,
          event: "DEAL_WON",
          lead: dto,
          appOrigin: resolvePublicOrigin(req),
        });
      }
    }

    return NextResponse.json({ success: true, lead: dto });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2025") {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    console.error("PATCH /api/leads/[id] error:", err);
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.lead.delete({ where: { id } });
    await Promise.all([deleteLeadContactMeta(id), deleteEmailTrackingForLead(id)]);
    emitRealtimeEvent({ type: "lead:deleted", leadId: id });
    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === "P2025") {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }
    console.error("DELETE /api/leads/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete lead" }, { status: 500 });
  }
}
