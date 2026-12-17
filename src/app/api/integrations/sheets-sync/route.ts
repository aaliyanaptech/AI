import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getLeadContactMetaMap } from "@/lib/contact-name";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { buildSheetsRowFromLead, pushRowsToSheetsWebhook } from "@/lib/sheets-sync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const syncSchema = z.object({
  mode: z.enum(["test", "sync_all"]).default("test"),
  webhookUrl: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = syncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid sync request" }, { status: 400 });
    }

    const settings = await getEffectiveSettings();
    const webhookUrl = (parsed.data.webhookUrl || settings.sheetsWebhookUrl || "").trim();
    if (!webhookUrl) {
      return NextResponse.json(
        { error: "Paste your Google Sheets Apps Script or Make/Zapier Webhook URL first." },
        { status: 400 }
      );
    }

    const origin = resolvePublicOrigin(req).replace(/\/$/, "");

    if (parsed.data.mode === "test") {
      const sampleRow = buildSheetsRowFromLead(
        {
          id: "test_ping",
          slug: "sample-lead",
          businessName: `${settings.agencyName} Connection Test`,
          category: "Agency CRM Sync",
          city: "Live Test",
          contactName: "Test Owner",
          extractedEmail: "test@example.com",
          phone: "+1 555-0100",
          leadScore: 95,
          emailStatus: "REPLIED",
          dealStage: "PROPOSAL_SENT",
          dealValue: 2500,
          privateNotes: "LeadForge AI Google Sheets / CRM Webhook verified!",
        },
        "TEST_PING",
        origin
      );
      const res = await pushRowsToSheetsWebhook({
        webhookUrl,
        event: "TEST_PING",
        rows: [sampleRow],
      });
      if (!res.ok) {
        return NextResponse.json({ error: res.error || "Webhook test failed" }, { status: 502 });
      }
      return NextResponse.json({
        success: true,
        message: "Test row delivered to your Google Sheet / CRM Webhook!",
      });
    }

    const [leads, contactMetaMap] = await Promise.all([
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
        },
        orderBy: { createdAt: "desc" },
        take: 250,
      }),
      getLeadContactMetaMap().catch(() => new Map()),
    ]);

    if (leads.length === 0) {
      return NextResponse.json({ error: "No leads found to sync yet." }, { status: 400 });
    }

    const rows = leads.map((l) => {
      const dto = serializeLead(l, { includeHtml: false });
      const meta = contactMetaMap.get(l.id);
      if (meta) dto.contactName = meta.contactName || null;
      return buildSheetsRowFromLead(dto, "MANUAL_SYNC", origin);
    });

    const result = await pushRowsToSheetsWebhook({
      webhookUrl,
      event: "MANUAL_SYNC",
      rows,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error || "Sync failed" }, { status: 502 });
    }

    emitActivityLog({
      stage: null,
      level: "success",
      message: `Synced ${rows.length} leads to Google Sheets / CRM Webhook.`,
    });

    return NextResponse.json({
      success: true,
      syncedCount: rows.length,
      message: `Synced ${rows.length} lead(s) to Google Sheets / CRM!`,
    });
  } catch (err) {
    console.error("POST /api/integrations/sheets-sync error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to sync to Sheets" },
      { status: 500 }
    );
  }
}
