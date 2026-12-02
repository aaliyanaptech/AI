import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ConfigurationError } from "@/lib/ai-builder";
import { serializeLead } from "@/lib/lead-serializer";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { scrapeLeadsRealtime } from "@/lib/scraper";
import { getEffectiveSettings } from "@/lib/settings";
import type { LeadDTO } from "@/lib/types";

const scrapeSchema = z.object({
  category: z.string().trim().min(2, "Business category is required").max(80),
  city: z.string().trim().min(2, "City is required").max(80),
  count: z.coerce.number().int().min(1).max(50).default(10),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = scrapeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid search parameters", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { category, city, count } = parsed.data;
    const settings = await getEffectiveSettings();
    const createdLeads: LeadDTO[] = [];

    emitRealtimeEvent({ type: "stage", stage: 1, label: "Find Leads" });

    const { provider, warning } = await scrapeLeadsRealtime({
      category,
      city,
      count,
      settings,
      onCandidate: async (c) => {
        emitRealtimeEvent({ type: "stage", stage: 2, label: "Collect Data" });
        const created = await prisma.lead.create({
          data: {
            slug: c.slug,
            businessName: c.businessName,
            category: c.category,
            city: c.city,
            address: c.address,
            phone: c.phone,
            rating: c.rating,
            reviewCount: c.reviewCount,
            reviewsSummary: JSON.stringify(c.reviewsSummary),
            existingWebsite: c.existingWebsite,
            extractedEmail: c.extractedEmail,
            emailSource: c.emailSource,
            businessDescription: c.businessDescription,
            scrapedPageTitle: c.scrapedPageTitle,
            scrapedMetaDescription: c.scrapedMetaDescription,
            websiteStatus: c.websiteStatus,
            pipelineStage: 2,
            emailStatus: "NOT_SENT",
            sourceProvider: c.sourceProvider,
          },
          include: { emails: { orderBy: { createdAt: "asc" } } },
        });

        const dto = serializeLead(created);
        createdLeads.push(dto);
        emitRealtimeEvent({ type: "lead:created", lead: dto });
        emitActivityLog({
          stage: 2,
          level: "success",
          leadId: dto.id,
          message: `Found ${dto.businessName} (${dto.websiteStatus === "NO_WEBSITE" ? "No Website" : "Needs Redesign"}${dto.extractedEmail ? ` · ${dto.extractedEmail}` : ""})`,
        });
      },
    });

    emitRealtimeEvent({ type: "stage", stage: null });

    if (createdLeads.length === 0) {
      emitActivityLog({
        stage: 1,
        level: "warning",
        message: `No live businesses returned for "${category}" in ${city} via ${provider}.`,
      });
      return NextResponse.json(
        {
          error: `No live businesses found for "${category}" in ${city}. Try a broader category/city or configure Google Places / SerpApi in /settings.`,
          provider,
          count: 0,
          leads: [],
        },
        { status: 404 }
      );
    }

    emitActivityLog({
      stage: 2,
      level: "success",
      message: `Completed live scrape: ${createdLeads.length} real business(es) imported via ${provider}.`,
    });

    return NextResponse.json({
      success: true,
      provider,
      warning: warning ?? null,
      count: createdLeads.length,
      leads: createdLeads,
    });
  } catch (err) {
    emitRealtimeEvent({ type: "stage", stage: null });
    const message = err instanceof Error ? err.message : "Failed to scrape leads";
    emitActivityLog({ stage: 1, level: "error", message: `Scrape failed: ${message}` });
    const status = err instanceof ConfigurationError ? err.statusCode : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
