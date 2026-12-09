import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { resolvePublicOrigin } from "@/lib/oauth-mail";
import { prisma } from "@/lib/prisma";
import { emitActivityLog } from "@/lib/realtime";
import { getEffectiveSettings } from "@/lib/settings";
import {
  deleteVercelDemoProjects,
  listVercelDemoProjects,
  resolvePublicDemoOrigin,
} from "@/lib/vercel-deploy";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const cleanupSchema = z.object({
  maxDelete: z.coerce.number().int().min(1).max(50).optional().default(30),
  olderThanDays: z.coerce.number().min(0).max(3650).optional().default(0),
  migrateLeadUrls: z.boolean().optional().default(true),
});

export async function GET() {
  try {
    const settings = await getEffectiveSettings();
    const scan = await listVercelDemoProjects(settings.vercelToken);
    return NextResponse.json({
      success: true,
      totalProjects: scan.totalProjects,
      demoProjectsCount: scan.demoProjects.length,
      protectedProjectsCount: scan.protectedProjectsCount,
      oldestDemoProjects: scan.demoProjects.slice(0, 10),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to scan Vercel projects";
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = cleanupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid cleanup options", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const settings = await getEffectiveSettings();
    const result = await deleteVercelDemoProjects({
      vercelToken: settings.vercelToken,
      maxDelete: parsed.data.maxDelete,
      olderThanDays: parsed.data.olderThanDays,
    });

    let migratedLeadsCount = 0;
    const publicDemoOrigin = resolvePublicDemoOrigin(settings, resolvePublicOrigin(req));

    if (
      parsed.data.migrateLeadUrls &&
      publicDemoOrigin &&
      result.deletedProjects.length > 0
    ) {
      const deletedNames = result.deletedProjects.map((p) => p.name.toLowerCase());
      const leadsWithVercelUrls = await prisma.lead.findMany({
        where: {
          demoUrl: { contains: ".vercel.app" },
          generatedHtml: { not: null },
        },
        select: { id: true, slug: true, demoUrl: true },
      });

      const toMigrate = leadsWithVercelUrls.filter((lead) => {
        const lowerUrl = (lead.demoUrl ?? "").toLowerCase();
        let host = "";
        try {
          host = new URL(lowerUrl).hostname;
        } catch {
          return false;
        }
        return deletedNames.some(
          (name) =>
            host === `${name}.vercel.app` ||
            new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-[a-z0-9]{6,}\\.vercel\\.app$`).test(host)
        );
      });

      for (const lead of toMigrate) {
        await prisma.lead
          .update({
            where: { id: lead.id },
            data: {
              demoUrl: `${publicDemoOrigin}/demo/${encodeURIComponent(lead.slug)}`,
              vercelDeploymentId: `edge_migrated_${Date.now().toString(36)}`,
              vercelStatus: "READY",
            },
          })
          .catch(() => {});
        migratedLeadsCount++;
      }
    }

    emitActivityLog({
      stage: 5,
      level: result.deletedProjects.length > 0 ? "success" : "info",
      message:
        result.deletedProjects.length > 0
          ? `Cleaned up ${result.deletedProjects.length} old Vercel demo-* projects (${result.remainingTotalProjects} total remaining on Vercel${migratedLeadsCount > 0 ? `, migrated ${migratedLeadsCount} lead links to /demo` : ""}).`
          : "No matching old Vercel demo-* projects found to delete.",
    });

    return NextResponse.json({
      success: true,
      deletedCount: result.deletedProjects.length,
      failedCount: result.failedCount,
      remainingDemoProjects: result.remainingDemoProjects,
      remainingTotalProjects: result.remainingTotalProjects,
      migratedLeadsCount,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to clean up Vercel projects";
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
