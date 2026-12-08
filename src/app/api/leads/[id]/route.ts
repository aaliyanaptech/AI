import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serializeLead } from "@/lib/lead-serializer";
import { prisma } from "@/lib/prisma";
import { emitRealtimeEvent } from "@/lib/realtime";

const patchLeadSchema = z.object({
  extractedEmail: z.string().email().optional(),
  emailStatus: z
    .enum(["NOT_SENT", "EMAILED", "FOLLOW_UP_SENT", "REPLIED", "MEETING_BOOKED"])
    .optional(),
  meetingNotes: z.string().max(400).optional(),
  offerType: z.enum(["website", "erp_system", "ai_automation", "client_portal"]).optional(),
  targetCountry: z.enum(["us", "ca", "gb", "au", "ae"]).optional(),
  dealValue: z.coerce.number().int().min(0).max(5000000).optional(),
  dealStage: z.enum(["", "PROPOSAL_SENT", "WON", "LOST"]).optional(),
  privateNotes: z.string().max(2000).nullable().optional(),
});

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
    return NextResponse.json({ lead: serializeLead(lead) });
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

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        ...(parsed.data.extractedEmail
          ? { extractedEmail: parsed.data.extractedEmail, emailSource: "manual" }
          : {}),
        ...(parsed.data.emailStatus ? { emailStatus: parsed.data.emailStatus } : {}),
        ...(parsed.data.meetingNotes !== undefined
          ? { meetingNotes: parsed.data.meetingNotes }
          : {}),
        ...(parsed.data.offerType ? { offerType: parsed.data.offerType } : {}),
        ...(parsed.data.targetCountry ? { targetCountry: parsed.data.targetCountry } : {}),
        ...(parsed.data.dealValue !== undefined ? { dealValue: parsed.data.dealValue } : {}),
        ...(parsed.data.dealStage !== undefined ? { dealStage: parsed.data.dealStage } : {}),
        ...(parsed.data.privateNotes !== undefined
          ? { privateNotes: parsed.data.privateNotes }
          : {}),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const dto = serializeLead(updated);
    emitRealtimeEvent({ type: "lead:updated", lead: dto });

    return NextResponse.json({ success: true, lead: dto });
  } catch (err) {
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
    emitRealtimeEvent({ type: "lead:deleted", leadId: id });
    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    console.error("DELETE /api/leads/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete lead" }, { status: 500 });
  }
}
