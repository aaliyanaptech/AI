"use client";

import { Trophy, TrendingUp, BarChart3, MapPin } from "lucide-react";
import type { LeadDTO } from "@/lib/types";

interface GroupStats {
  name: string;
  total: number;
  sent: number;
  opened: number;
  clicked: number;
  replied: number;
  booked: number;
  openRate: number;
  replyRate: number;
  score: number;
}

function computeStats(leads: LeadDTO[], keyFn: (l: LeadDTO) => string): GroupStats[] {
  const map = new Map<string, LeadDTO[]>();
  for (const lead of leads) {
    const key = keyFn(lead).trim() || "Other";
    const arr = map.get(key) ?? [];
    arr.push(lead);
    map.set(key, arr);
  }

  return Array.from(map.entries())
    .map(([name, list]) => {
      const sentList = list.filter((l) => l.emailStatus !== "NOT_SENT");
      const sent = sentList.length;
      const opened = sentList.filter((l) => (l.openCount ?? 0) > 0).length;
      const clicked = sentList.filter((l) => (l.clickCount ?? 0) > 0).length;
      const replied = sentList.filter(
        (l) => l.replied || l.emailStatus === "REPLIED" || l.emailStatus === "MEETING_BOOKED"
      ).length;
      const booked = sentList.filter((l) => l.emailStatus === "MEETING_BOOKED").length;

      const openRate = sent > 0 ? Math.round((opened / sent) * 100) : 0;
      const replyRate = sent > 0 ? Math.round((replied / sent) * 100) : 0;
      // Weighted performance score prioritizing bookings > replies > clicks > opens
      const score = booked * 50 + replied * 25 + clicked * 10 + opened * 3;

      return {
        name,
        total: list.length,
        sent,
        opened,
        clicked,
        replied,
        booked,
        openRate,
        replyRate,
        score,
      };
    })
    .sort((a, b) => b.score - a.score || b.sent - a.sent || b.total - a.total);
}

function escapeCsvCell(val: string | number | boolean | null | undefined): string {
  const raw = val === null || val === undefined ? "" : String(val);
  // Mitigate CSV formula injection cleanly and escape quotes
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportLeadsToCsv(leads: LeadDTO[]): void {
  const headers = [
    "Business Name",
    "Category",
    "City",
    "Contact Name",
    "Contact Title",
    "Email",
    "Phone",
    "Existing Website",
    "Demo URL",
    "Email Status",
    "Sequence Step",
    "Opens",
    "Clicks",
    "Replied",
    "Rating",
    "Reviews",
    "Primary Website Hook",
    "LinkedIn URL",
    "Created At",
  ];

  const rows = leads.map((l) => [
    l.businessName,
    l.category,
    l.city,
    l.contactName ?? "",
    l.contactTitle ?? "",
    l.extractedEmail ?? "",
    l.phone ?? "",
    l.existingWebsite ?? "",
    l.demoUrl ?? "",
    l.emailStatus,
    `${l.sequenceStep}/4`,
    l.openCount ?? 0,
    l.clickCount ?? 0,
    l.replied ? "Yes" : "No",
    l.rating,
    l.reviewCount,
    l.websitePainPoints?.primaryHook ?? "",
    l.linkedinUrl ?? "",
    l.createdAt,
  ]);

  const csvContent =
    [headers, ...rows].map((row) => row.map(escapeCsvCell).join(",")).join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `leadforge-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function CampaignAnalyticsPanel({
  leads,
  onSelectQuery,
}: {
  leads: LeadDTO[];
  onSelectQuery?: (q: string) => void;
}) {
  const byCategory = computeStats(leads, (l) => l.category);
  const byCity = computeStats(leads, (l) => l.city).slice(0, 6);
  const winner = byCategory.find((c) => c.sent > 0) ?? byCategory[0] ?? null;

  const sentTotal = leads.filter((l) => l.emailStatus !== "NOT_SENT").length;
  const openTotal = leads.filter((l) => (l.openCount ?? 0) > 0).length;
  const clickTotal = leads.filter((l) => (l.clickCount ?? 0) > 0).length;
  const replyTotal = leads.filter(
    (l) =>
      l.emailStatus !== "BOUNCED" &&
      l.emailStatus !== "UNSUBSCRIBED" &&
      (l.replied || l.emailStatus === "REPLIED" || l.emailStatus === "MEETING_BOOKED")
  ).length;

  return (
    <div className="border-b border-white/[0.07] bg-[#101016] p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-[#F97316]" />
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-zinc-200">
            Niche Winner &amp; Conversion Funnel Analytics
          </h3>
        </div>
        {winner && winner.sent > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-300">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            <span>
              Top Winner Niche: {winner.name} ({winner.openRate}% open · {winner.replyRate}% reply)
            </span>
          </div>
        )}
      </div>

      {/* Funnel Bars */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          {
            label: "Sent",
            val: sentTotal,
            pct: leads.length > 0 ? Math.round((sentTotal / leads.length) * 100) : 0,
            bar: "bg-blue-500",
          },
          {
            label: "Opened",
            val: openTotal,
            pct: sentTotal > 0 ? Math.round((openTotal / sentTotal) * 100) : 0,
            bar: "bg-cyan-400",
          },
          {
            label: "Demo Clicked",
            val: clickTotal,
            pct: sentTotal > 0 ? Math.round((clickTotal / sentTotal) * 100) : 0,
            bar: "bg-[#F97316]",
          },
          {
            label: "Replied / Booked",
            val: replyTotal,
            pct: sentTotal > 0 ? Math.round((replyTotal / sentTotal) * 100) : 0,
            bar: "bg-[#10B981]",
          },
        ].map((step) => (
          <div
            key={step.label}
            className="rounded-xl border border-white/[0.06] bg-[#14141B] p-3"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400">{step.label}</span>
              <span className="font-mono font-bold text-white">
                {step.val} <span className="text-zinc-500">({step.pct}%)</span>
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className={`h-full rounded-full ${step.bar}`}
                style={{ width: `${Math.min(100, Math.max(step.val > 0 ? 6 : 0, step.pct))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Niche Breakdown */}
        <div className="rounded-xl border border-white/[0.06] bg-[#14141B] p-3.5 lg:col-span-7">
          <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <TrendingUp className="h-3.5 w-3.5 text-[#FB923C]" />
            <span>Performance by Business Niche (Click row to filter)</span>
          </p>
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {byCategory.map((row, idx) => (
              <button
                key={row.name}
                type="button"
                onClick={() => onSelectQuery?.(row.name)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.04] bg-[#0B0B0F] px-3 py-2 text-left text-xs transition hover:border-[#F97316]/35"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {idx === 0 && row.sent > 0 && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-amber-300">
                      #1
                    </span>
                  )}
                  <span className="truncate font-semibold text-zinc-100">{row.name}</span>
                  <span className="shrink-0 font-mono text-[10px] text-zinc-500">
                    {row.total} leads
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-3 font-mono text-[11px]">
                  <span className="text-blue-300">{row.sent} sent</span>
                  <span className="text-cyan-300">{row.openRate}% open</span>
                  <span className="text-[#FB923C]">{row.clicked} clk</span>
                  <span className="text-[#34D399]">{row.replied} rep</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* City Breakdown */}
        <div className="rounded-xl border border-white/[0.06] bg-[#14141B] p-3.5 lg:col-span-5">
          <p className="mb-2.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            <MapPin className="h-3.5 w-3.5 text-sky-400" />
            <span>Top Cities</span>
          </p>
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {byCity.map((row) => (
              <button
                key={row.name}
                type="button"
                onClick={() => onSelectQuery?.(row.name)}
                className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.04] bg-[#0B0B0F] px-3 py-2 text-left text-xs transition hover:border-sky-400/35"
              >
                <span className="truncate font-medium text-zinc-200">{row.name}</span>
                <div className="flex shrink-0 items-center gap-2.5 font-mono text-[11px]">
                  <span className="text-zinc-400">{row.sent} sent</span>
                  <span className="text-cyan-300">{row.openRate}% open</span>
                  <span className="text-[#34D399]">{row.replied} rep</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
