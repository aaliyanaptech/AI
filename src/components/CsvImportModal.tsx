"use client";

import { useState, useMemo } from "react";
import { Upload, X, FileSpreadsheet, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import {
  COUNTRY_PROFILES,
  OFFER_PROFILES,
  type OfferTrack,
  type TargetCountryCode,
} from "@/lib/offer-country";
import { readApiJson } from "@/lib/safe-fetch";
import type { LeadDTO } from "@/lib/types";

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (leads: LeadDTO[], summary: { importedCount: number; duplicatesSkipped: number }) => void;
}

/** RFC-4180 compliant lightweight CSV parser (handles quoted commas & Excel BOM cleanly) */
function parseCsvText(raw: string): string[][] {
  const text = raw.replace(/^\uFEFF/, "").trim();
  if (!text) return [];
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" && next === "\n") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

function guessCol(headers: string[], patterns: RegExp[]): number {
  for (const rx of patterns) {
    const idx = headers.findIndex((h) => rx.test(h.toLowerCase().trim()));
    if (idx >= 0) return idx;
  }
  return -1;
}

export function CsvImportModal({ open, onClose, onImported }: CsvImportModalProps) {
  const [rawCsv, setRawCsv] = useState("");
  const [fileName, setFileName] = useState("");
  const [offerType, setOfferType] = useState<OfferTrack>("website");
  const [targetCountry, setTargetCountry] = useState<TargetCountryCode>("us");
  const [defaultCategory, setDefaultCategory] = useState("Local Business");
  const [defaultCity, setDefaultCity] = useState("Austin, TX");
  const [scanWebsites, setScanWebsites] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => {
    const grid = parseCsvText(rawCsv);
    if (grid.length < 2) return null;
    const headers = grid[0];
    const dataRows = grid.slice(1);

    const companyIdx = guessCol(headers, [
      /^(company|business|organization|account)\s*(name)?$/,
      /company|business|organization/,
    ]);
    const emailIdx = guessCol(headers, [/^email$/, /work email|email address|email/]);
    const fullNameIdx = guessCol(headers, [/^(full\s*name|contact\s*name|name|person)$/]);
    const firstIdx = guessCol(headers, [/^first\s*name$/]);
    const lastIdx = guessCol(headers, [/^last\s*name$/]);
    const titleIdx = guessCol(headers, [/^title$/, /job title|role|position/]);
    const websiteIdx = guessCol(headers, [/^website$/, /company website|domain|url/]);
    const phoneIdx = guessCol(headers, [/^phone$/, /mobile|telephone|corporate phone/]);
    const cityIdx = guessCol(headers, [/^city$/, /location|company city/]);
    const stateIdx = guessCol(headers, [/^state$/, /province|region|company state/]);
    const categoryIdx = guessCol(headers, [/^industry$/, /category|niche|vertical/]);
    const linkedinIdx = guessCol(headers, [/person linkedin|linkedin/]);

    const mapped = dataRows
      .map((r) => {
        const company = companyIdx >= 0 ? r[companyIdx] : "";
        const email = emailIdx >= 0 ? r[emailIdx] : "";
        const fullName =
          fullNameIdx >= 0
            ? r[fullNameIdx]
            : [firstIdx >= 0 ? r[firstIdx] : "", lastIdx >= 0 ? r[lastIdx] : ""]
                .filter(Boolean)
                .join(" ");
        const cityPart = cityIdx >= 0 ? r[cityIdx] : "";
        const statePart = stateIdx >= 0 ? r[stateIdx] : "";
        const combinedCity =
          cityPart && statePart && !cityPart.includes(",")
            ? `${cityPart}, ${statePart}`
            : cityPart || statePart || "";

        const businessName = company || fullName || email.split("@")[0] || "";
        return {
          businessName: businessName.trim(),
          email: email || null,
          contactName: fullName || null,
          contactTitle: titleIdx >= 0 ? r[titleIdx] || null : null,
          website: websiteIdx >= 0 ? r[websiteIdx] || null : null,
          phone: phoneIdx >= 0 ? r[phoneIdx] || null : null,
          city: combinedCity || null,
          category: categoryIdx >= 0 ? r[categoryIdx] || null : null,
          linkedinUrl: linkedinIdx >= 0 ? r[linkedinIdx] || null : null,
        };
      })
      .filter((item) => item.businessName.length > 0);

    return { headers, mapped };
  }, [rawCsv]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);
    const text = await file.text();
    setRawCsv(text);
  };

  const handleImport = async () => {
    if (!parsed || parsed.mapped.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/leads/import-csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: parsed.mapped.slice(0, 250),
          offerType,
          targetCountry,
          defaultCategory,
          defaultCity,
          scanWebsites,
        }),
      });
      const data = (await readApiJson(res)) as {
        leads?: LeadDTO[];
        importedCount?: number;
        duplicatesSkipped?: number;
        error?: string;
      };
      if (!res.ok || !data.leads) {
        throw new Error(data.error || "Import failed");
      }
      onImported(data.leads, {
        importedCount: data.importedCount ?? data.leads.length,
        duplicatesSkipped: data.duplicatesSkipped ?? 0,
      });
      setRawCsv("");
      setFileName("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import CSV");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-white/15 bg-[#14141B] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">
                Bulk CSV / Apollo / Sales Navigator Importer
              </h2>
              <p className="text-xs text-zinc-400">
                Upload up to 250 leads — auto-maps columns, skips duplicates, scans live pain points,
                and tags your Offer &amp; Country.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0B0B0F] p-5 text-center transition hover:border-emerald-400/50">
            <Upload className="h-5 w-5 text-emerald-400" />
            <span className="mt-1.5 text-xs font-semibold text-zinc-200">
              {fileName ? `Loaded: ${fileName}` : "Click to choose .CSV file (Apollo, LinkedIn, Excel)"}
            </span>
            <span className="mt-0.5 text-[11px] text-zinc-500">
              Auto-detects Company, Email, Contact Name, Title, Website, Phone, City, Industry, LinkedIn
            </span>
            <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
          </label>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-zinc-400">
              Or Paste CSV Rows Directly (Header Row First)
            </label>
            <textarea
              rows={4}
              value={rawCsv}
              onChange={(e) => setRawCsv(e.target.value)}
              placeholder={"Company,First Name,Last Name,Email,Website,City,Industry\nGroff Lumber,John,Groff,john@grofflumber.com,https://grofflumber.com,Toronto ON,Lumber Supply"}
              className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-3 font-mono text-[11px] text-zinc-200 placeholder-zinc-600 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Assign Offer Pitch Track
              </label>
              <select
                value={offerType}
                onChange={(e) => setOfferType(e.target.value as OfferTrack)}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              >
                {(Object.keys(OFFER_PROFILES) as OfferTrack[]).map((k) => (
                  <option key={k} value={k}>
                    {OFFER_PROFILES[k].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Target Country &amp; Currency
              </label>
              <select
                value={targetCountry}
                onChange={(e) => {
                  const next = e.target.value as TargetCountryCode;
                  setTargetCountry(next);
                  setDefaultCity(
                    `${COUNTRY_PROFILES[next].defaultCity}, ${COUNTRY_PROFILES[next].shortLabel}`
                  );
                }}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-emerald-400 focus:outline-none"
              >
                {(Object.keys(COUNTRY_PROFILES) as TargetCountryCode[]).map((c) => (
                  <option key={c} value={c}>
                    {COUNTRY_PROFILES[c].name} ({COUNTRY_PROFILES[c].currencySymbol.trim()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Fallback Niche / Category (if CSV column blank)
              </label>
              <input
                type="text"
                value={defaultCategory}
                onChange={(e) => setDefaultCategory(e.target.value)}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Fallback City (if CSV column blank)
              </label>
              <input
                type="text"
                value={defaultCity}
                onChange={(e) => setDefaultCity(e.target.value)}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#0B0B0F] px-3 py-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={scanWebsites}
              onChange={(e) => setScanWebsites(e.target.checked)}
              className="h-3.5 w-3.5 accent-emerald-500"
            />
            <span>
              Auto-scan live websites on import (scans up to first 15 sites with URLs for SSL, PDF catalog, chat &amp; ERP gaps)
            </span>
          </label>

          {parsed && parsed.mapped.length > 0 && (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  Detected {parsed.mapped.length} lead row{parsed.mapped.length === 1 ? "" : "s"}
                  {parsed.mapped.length > 250 ? " (will import first 250 per batch)" : ""} — preview:
                </span>
              </div>
              <div className="mt-2 space-y-1 font-mono text-[11px] text-zinc-300">
                {parsed.mapped.slice(0, 4).map((r, i) => (
                  <p key={i} className="truncate">
                    {i + 1}. <strong>{r.businessName}</strong> · {r.email || "No email"} ·{" "}
                    {r.contactName || "Team"} · {r.city || defaultCity}
                  </p>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.08]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleImport()}
              disabled={!parsed || parsed.mapped.length === 0 || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Importing &amp; Scanning...</span>
                </>
              ) : (
                <>
                  <Upload className="h-3.5 w-3.5" />
                  <span>Import {Math.min(250, parsed?.mapped.length ?? 0)} Lead(s)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
