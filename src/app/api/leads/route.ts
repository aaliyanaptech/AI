import { NextRequest, NextResponse } from "next/server";
import { getLeadContactMetaMap } from "@/lib/contact-name";
import { getLeadTrackingSummaryMap } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { getDefaultEmailAccount } from "@/lib/mail-accounts";
import { prisma } from "@/lib/prisma";
import { emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings, getIntegrationStatus } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export async function GET() {
  try {
    const [leads, settings, activeMailbox, contactMetaMap, trackingMap] = await Promise.all([
      prisma.lead.findMany({
        include: {
          emails: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      getEffectiveSettings(),
      getDefaultEmailAccount(),
      getLeadContactMetaMap().catch(() => new Map()),
      getLeadTrackingSummaryMap().catch(() => new Map()),
    ]);

    const serialized = leads.map((lead) => {
      const dto = serializeLead(lead);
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
    });
  } catch (err) {
    console.error("GET /api/leads error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load leads" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get("id");
    if (id) {
      await prisma.lead.delete({ where: { id } });
      emitRealtimeEvent({ type: "lead:deleted", leadId: id });
      return NextResponse.json({ success: true, deletedId: id });
    }
    const { count } = await prisma.lead.deleteMany({});
    emitRealtimeEvent({ type: "leads:cleared" });
    return NextResponse.json({ success: true, deletedCount: count });
  } catch (err) {
    console.error("DELETE /api/leads error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete leads" },
      { status: 500 }
    );
  }
}
