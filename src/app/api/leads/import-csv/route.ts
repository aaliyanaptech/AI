import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { saveLeadContactMeta } from "@/lib/contact-name";
import { LeadDuplicateAnalyzer } from "@/lib/dedup";
import { verifyEmailMxDeliverability } from "@/lib/deliverability";
import { cleanScrapedBusinessName, computeGoldLeadScore } from "@/lib/lead-quality";
import { serializeLead } from "@/lib/lead-serializer";
import { normalizeCountryCode, normalizeOfferTrack } from "@/lib/offer-country";
import { prisma } from "@/lib/prisma";
import { emitActivityLog, emitRealtimeEvent } from "@/lib/realtime";
import { enrichFromWebsiteUrl } from "@/lib/scraper";
import type { LeadDTO, WebsiteStatus } from "@/lib/types";
import { buildNoWebsitePainPointAudit } from "@/lib/website-audit";

export const runtime = "nodejs";
export const maxDuration = 60;

const csvRowSchema = z.object({
  businessName: z.string().trim().min(1).max(140),
  email: z.string().trim().max(140).optional().nullable(),
  contactName: z.string().trim().max(120).optional().nullable(),
  contactTitle: z.string().trim().max(120).optional().nullable(),
  linkedinUrl: z.string().trim().max(300).optional().nullable(),
  website: z.string().trim().max(260).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  category: z.string().trim().max(100).optional().nullable(),
  address: z.string().trim().max(200).optional().nullable(),
  notes: z.string().trim().max(600).optional().nullable(),
});

const importCsvSchema = z.object({
  rows: z.array(csvRowSchema).min(1).max(250),
  offerType: z.enum(["website", "erp_system", "ai_automation", "client_portal"]).default("website"),
  targetCountry: z.enum(["us", "ca", "gb", "au", "ae"]).default("us"),
  defaultCategory: z.string().trim().max(80).default("Local Business"),
  defaultCity: z.string().trim().max(80).default("United States"),
  scanWebsites: z.boolean().default(true),
});

function normalizeWebsite(raw?: string | null): string | null {
  const s = (raw ?? "").trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (s.includes(".") && !s.includes(" ")) return `https://${s}`;
  return null;
}

function normalizeEmail(raw?: string | null): string | null {
  const s = (raw ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? s : null;
}

function buildUniqueSlug(name: string, city: string): string {
  const base = `${name}-${city}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 44);
  const rand = crypto.randomBytes(3).toString("hex");
  return `${base || "lead"}-${rand}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = importCsvSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid CSV import payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { rows, defaultCategory, defaultCity, scanWebsites } = parsed.data;
    const offerType = normalizeOfferTrack(parsed.data.offerType);
    const targetCountry = normalizeCountryCode(parsed.data.targetCountry);

    const dedup = await LeadDuplicateAnalyzer.loadFromDatabase();
    const createdLeads: LeadDTO[] = [];
    let duplicatesSkipped = 0;
    let scannedCount = 0;
    const MAX_LIVE_SCANS = 15; // Safe within Vercel 60s timeout

    // Filter duplicates first
    const eligible = rows.filter((row) => {
      const email = normalizeEmail(row.email);
      const website = normalizeWebsite(row.website);
      const city = (row.city || defaultCity || "Unknown").trim();
      const check = dedup.check({
        businessName: row.businessName,
        city,
        existingWebsite: website,
        extractedEmail: email,
        phone: row.phone ?? null,
      });
      if (check.isDuplicate) {
        duplicatesSkipped++;
        return false;
      }
      dedup.remember({
        businessName: row.businessName,
        city,
        existingWebsite: website,
        extractedEmail: email,
        phone: row.phone ?? null,
      });
      return true;
    });

    // Process in small batches of 5 for fast parallel website pain-point scans
    const BATCH_SIZE = 5;
    for (let i = 0; i < eligible.length; i += BATCH_SIZE) {
      const slice = eligible.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        slice.map(async (row) => {
          const website = normalizeWebsite(row.website);
          let email = normalizeEmail(row.email);
          const city = (row.city || defaultCity || "Unknown").trim();
          const category = (row.category || defaultCategory || "Local Business").trim();
          const websiteStatus: WebsiteStatus = website ? "NEEDS_REDESIGN" : "NO_WEBSITE";

          let siteData = null;
          if (scanWebsites && website && scannedCount < MAX_LIVE_SCANS) {
            scannedCount++;
            siteData = await enrichFromWebsiteUrl(website, {
              businessName: row.businessName,
            }).catch(() => null);
            if (!email && siteData?.extractedEmail) {
              email = siteData.extractedEmail;
            }
          }

          const cleanedName = cleanScrapedBusinessName({
            rawName: row.businessName,
            existingWebsite: website,
            extractedEmail: email,
            scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
            fallbackCategory: category,
          });

          const painPoints =
            siteData?.websitePainPoints ??
            buildNoWebsitePainPointAudit({
              businessName: cleanedName,
              city,
              rating: 0,
              reviewCount: 0,
              websiteStatus,
            });

          let mxValid: boolean | null = null;
          if (email) {
            const mx = await verifyEmailMxDeliverability(email).catch(() => null);
            if (mx) mxValid = mx.valid;
          }
          const contactName = row.contactName || siteData?.contactName || null;
          const leadScore = computeGoldLeadScore({
            businessName: cleanedName,
            extractedEmail: email,
            mxValid,
            phone: row.phone || null,
            existingWebsite: website,
            websiteStatus,
            rating: 0,
            reviewCount: 0,
            websitePainPoints: painPoints,
            facebookUrl: siteData?.facebookUrl ?? null,
            instagramUrl: siteData?.instagramUrl ?? null,
            contactName,
          });

          const created = await prisma.lead.create({
            data: {
              slug: buildUniqueSlug(cleanedName, city),
              businessName: cleanedName,
              category,
              city,
              address: row.address || null,
              phone: row.phone || null,
              rating: 0,
              reviewCount: 0,
              reviewsSummary: "[]",
              existingWebsite: website,
              extractedEmail: email,
              emailSource: row.email ? "csv_import" : siteData?.emailSource ?? null,
              businessDescription: siteData?.businessDescription ?? null,
              scrapedPageTitle: siteData?.scrapedPageTitle ?? null,
              scrapedMetaDescription: siteData?.scrapedMetaDescription ?? null,
              websitePainPoints: JSON.stringify(painPoints),
              websiteStatus,
              offerType,
              targetCountry,
              privateNotes: row.notes || null,
              pipelineStage: 2,
              emailStatus: "NOT_SENT",
              sourceProvider: "csv_import",
              leadScore,
              mxValid,
              facebookUrl: siteData?.facebookUrl ?? null,
              instagramUrl: siteData?.instagramUrl ?? null,
              brandDnaJson: siteData?.brandDna ? JSON.stringify(siteData.brandDna) : null,
            },
            include: { emails: { orderBy: { createdAt: "asc" } } },
          });

          if (contactName || row.contactTitle || row.linkedinUrl) {
            await saveLeadContactMeta({
              leadId: created.id,
              contactName,
              contactTitle: row.contactTitle || null,
              linkedinUrl: row.linkedinUrl || null,
            }).catch(() => {});
          }

          const dto = serializeLead(created);
          dto.contactName = contactName;
          dto.contactTitle = row.contactTitle || null;
          dto.linkedinUrl = row.linkedinUrl || null;
          return dto;
        })
      );

      for (const dto of batchResults) {
        createdLeads.push(dto);
        emitRealtimeEvent({ type: "lead:created", lead: dto });
      }
    }

    emitActivityLog({
      stage: 2,
      level: "success",
      message: `CSV Import complete: ${createdLeads.length} lead(s) added (${duplicatesSkipped} duplicate(s) skipped · ${offerType.toUpperCase()} / ${targetCountry.toUpperCase()}).`,
    });

    return NextResponse.json({
      success: true,
      importedCount: createdLeads.length,
      duplicatesSkipped,
      leads: createdLeads,
    });
  } catch (err) {
    console.error("POST /api/leads/import-csv error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "CSV import failed" },
      { status: 500 }
    );
  }
}
