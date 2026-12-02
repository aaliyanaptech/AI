import { NextRequest, NextResponse } from "next/server";
import { serializeLead } from "@/lib/lead-serializer";
import { getDefaultEmailAccount } from "@/lib/mail-accounts";
import { prisma } from "@/lib/prisma";
import { emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings, getIntegrationStatus } from "@/lib/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [leads, settings, activeMailbox] = await Promise.all([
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
    ]);

    const serialized = leads.map(serializeLead);
    const now = Date.now();
    const dueFollowUps = serialized.filter(
      (l) =>
        l.emailStatus === "EMAILED" &&
        !l.replied &&
        l.followUpDueAt !== null &&
        new Date(l.followUpDueAt).getTime() <= now
    ).length;

    return NextResponse.json({
      leads: serialized,
      integrations: getIntegrationStatus(settings, activeMailbox),
      agencyName: settings.agencyName,
      calendarBookingLink: settings.calendarBookingLink,
      dueFollowUps,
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
