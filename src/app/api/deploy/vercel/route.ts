import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { getLeadContactMetaById } from "@/lib/contact-name";
import { getLeadTrackingSummary } from "@/lib/email-tracking";
import { serializeLead } from "@/lib/lead-serializer";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import { deployHtmlToVercel } from "@/lib/vercel-deploy";

export const runtime = "nodejs";
export const maxDuration = 60;

const deploySchema = z.object({
  leadId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = deploySchema.safeParse(body);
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
    if (!lead.generatedHtml) {
      return NextResponse.json(
        { error: "Website HTML has not been built yet. Run AI Build first." },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    emitRealtimeEvent({ type: "stage", stage: 5, label: "Go Live" });
    emitActivityLog({
      stage: 5,
      level: "info",
      leadId: lead.id,
      message:
        settings.demoHostingMode === "vercel_api"
          ? `Deploying ${lead.businessName} to Vercel live edge network...`
          : `Publishing ${lead.businessName} via Unlimited Built-In Edge Hosting...`,
    });

    const deployResult = await deployHtmlToVercel({
      slug: lead.slug,
      businessName: lead.businessName,
      html: lead.generatedHtml,
      settings,
      appOrigin: resolvePublicOrigin(req),
      offerType: lead.offerType,
    });

    const updated = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        demoUrl: deployResult.demoUrl,
        vercelDeploymentId: deployResult.vercelDeploymentId,
        vercelStatus: deployResult.vercelStatus,
        pipelineStage: Math.max(lead.pipelineStage, 5),
      },
      include: { emails: { orderBy: { createdAt: "asc" } } },
    });

    const [meta, track] = await Promise.all([
      getLeadContactMetaById(lead.id).catch(() => null),
      getLeadTrackingSummary(lead.id).catch(() => null),
    ]);
    const dto = serializeLead(updated, { includeHtml: false });
    if (meta) {
      dto.contactName = meta.contactName || null;
      dto.contactTitle = meta.contactTitle || null;
      dto.linkedinUrl = meta.linkedinUrl || null;
    }
    dto.openCount = track?.openCount ?? 0;
    dto.lastOpenedAt = track?.lastOpenedAt ?? null;
    dto.clickCount = track?.clickCount ?? 0;
    dto.lastClickedAt = track?.lastClickedAt ?? null;

    emitRealtimeEvent({ type: "lead:updated", lead: dto });
    emitRealtimeEvent({ type: "stage", stage: null });
    emitActivityLog({
      stage: 5,
      level: "success",
      leadId: dto.id,
      message: deployResult.fallbackNote
        ? `${deployResult.fallbackNote} Live URL: ${deployResult.demoUrl}`
        : `Published ${dto.businessName} live to ${deployResult.demoUrl}.`,
    });

    return NextResponse.json({
      success: true,
      demoUrl: deployResult.demoUrl,
      vercelDeploymentId: deployResult.vercelDeploymentId,
      hostingMode: deployResult.hostingMode,
      fallbackNote: deployResult.fallbackNote,
      lead: dto,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to deploy website to Vercel";
    emitActivityLog({ stage: 5, level: "error", message: `Vercel Deploy error: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
