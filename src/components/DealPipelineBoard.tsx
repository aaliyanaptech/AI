"use client";

import { useState, useMemo } from "react";
import {
  DollarSign,
  TrendingUp,
  Trophy,
  ExternalLink,
  Eye,
  Clock,
  Flame,
  CheckCircle2,
  MousePointerClick,
  Sparkles,
  FileText,
  UserCheck,
  RotateCcw,
  StickyNote,
  XCircle,
} from "lucide-react";
import {
  classifyEmailInboxType,
  normalizeOfferTrack,
  OFFER_PROFILES,
  resolveLeadCountry,
} from "@/lib/offer-country";
import { getLeadLocalTimeInfo } from "@/lib/timezone";
import type { DealStageOverride, LeadDTO } from "@/lib/types";

interface DealPipelineBoardProps {
  leads: LeadDTO[];
  busyLeadIds: Record<string, string>;
  onInspectLead: (lead: LeadDTO, initialTab?: "overview" | "website" | "thread") => void;
  onUpdateLeadCrm?: (
    leadId: string,
    updates: {
      dealValue?: number;
      dealStage?: DealStageOverride;
      privateNotes?: string | null;
    }
  ) => Promise<void>;
}

type KanbanColumnId =
  | "NEW"
  | "DEMO_LIVE"
  | "CONTACTED"
  | "HOT_ENGAGED"
  | "REPLIED"
  | "CALL_BOOKED"
  | "CLOSED_WON";

interface ColumnDef {
  id: KanbanColumnId;
  label: string;
  accentDot: string;
  borderAccent: string;
  badgeBg: string;
}

const COLUMNS: ColumnDef[] = [
  {
    id: "NEW",
    label: "New Leads",
    accentDot: "bg-zinc-400",
    borderAccent: "border-white/[0.08]",
    badgeBg: "bg-white/[0.06] text-zinc-300",
  },
  {
    id: "DEMO_LIVE",
    label: "Demo Live",
    accentDot: "bg-sky-400",
    borderAccent: "border-sky-400/25",
    badgeBg: "bg-sky-500/15 text-sky-300",
  },
  {
    id: "CONTACTED",
    label: "Contacted",
    accentDot: "bg-blue-400",
    borderAccent: "border-blue-400/25",
    badgeBg: "bg-blue-500/15 text-blue-300",
  },
  {
    id: "HOT_ENGAGED",
    label: "Hot Engaged",
    accentDot: "bg-[#F97316]",
    borderAccent: "border-[#F97316]/35",
    badgeBg: "bg-[#F97316]/15 text-[#FB923C]",
  },
  {
    id: "REPLIED",
    label: "Replied",
    accentDot: "bg-violet-400",
    borderAccent: "border-violet-400/35",
    badgeBg: "bg-violet-500/15 text-violet-300",
  },
  {
    id: "CALL_BOOKED",
    label: "Call Booked",
    accentDot: "bg-amber-400",
    borderAccent: "border-amber-400/35",
    badgeBg: "bg-amber-500/15 text-amber-300",
  },
  {
    id: "CLOSED_WON",
    label: "Closed Won",
    accentDot: "bg-[#10B981]",
    borderAccent: "border-[#10B981]/40",
    badgeBg: "bg-[#10B981]/15 text-[#34D399]",
  },
];

function resolveLeadColumn(lead: LeadDTO): KanbanColumnId | "LOST" {
  if (
    lead.dealStage === "LOST" ||
    lead.emailStatus === "BOUNCED" ||
    lead.emailStatus === "UNSUBSCRIBED"
  ) {
    return "LOST";
  }
  if (lead.dealStage === "WON") return "CLOSED_WON";
  if (lead.emailStatus === "MEETING_BOOKED") return "CALL_BOOKED";
  if (lead.replied || lead.emailStatus === "REPLIED") return "REPLIED";
  if (
    lead.dealStage === "PROPOSAL_SENT" ||
    (lead.clickCount ?? 0) > 0 ||
    (lead.openCount ?? 0) > 0
  ) {
    return "HOT_ENGAGED";
  }
  if (lead.emailStatus === "EMAILED" || lead.emailStatus === "FOLLOW_UP_SENT") {
    return "CONTACTED";
  }
  if (lead.demoUrl) return "DEMO_LIVE";
  return "NEW";
}

function getEffectiveDealValue(lead: LeadDTO): {
  localAmount: number;
  usdEquivalent: number;
  currencySymbol: string;
  isExplicit: boolean;
} {
  const country = resolveLeadCountry(lead.targetCountry, lead.city);
  if (typeof lead.dealValue === "number" && lead.dealValue > 0) {
    return {
      localAmount: lead.dealValue,
      usdEquivalent: Math.round(lead.dealValue / (country.priceMultiplier || 1)),
      currencySymbol: country.currencySymbol,
      isExplicit: true,
    };
  }
  const offer = OFFER_PROFILES[normalizeOfferTrack(lead.offerType)];
  const midTierUsd = offer.usdProposalTiers[1]?.usd ?? 999;
  const rawLocal = midTierUsd * country.priceMultiplier;
  const roundedLocal =
    rawLocal >= 2000
      ? Math.round(rawLocal / 100) * 100
      : rawLocal >= 500
        ? Math.round(rawLocal / 50) * 50
        : Math.round(rawLocal / 10) * 10;
  return {
    localAmount: roundedLocal,
    usdEquivalent: midTierUsd,
    currencySymbol: country.currencySymbol,
    isExplicit: false,
  };
}

function withAgencyPreviewParam(url: string): string {
  try {
    const u = new URL(url);
    u.searchParams.set("preview", "1");
    return u.toString();
  } catch {
    return url.includes("?") ? `${url}&preview=1` : `${url}?preview=1`;
  }
}

export function DealPipelineBoard({
  leads,
  busyLeadIds,
  onInspectLead,
  onUpdateLeadCrm,
}: DealPipelineBoardProps) {
  const [showLost, setShowLost] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const { grouped, lostLeads, stats } = useMemo(() => {
    const map: Record<KanbanColumnId, LeadDTO[]> = {
      NEW: [],
      DEMO_LIVE: [],
      CONTACTED: [],
      HOT_ENGAGED: [],
      REPLIED: [],
      CALL_BOOKED: [],
      CLOSED_WON: [],
    };
    const lost: LeadDTO[] = [];

    for (const lead of leads) {
      const col = resolveLeadColumn(lead);
      if (col === "LOST") lost.push(lead);
      else map[col].push(lead);
    }

    const sumUsd = (items: LeadDTO[]) =>
      items.reduce((acc, l) => acc + getEffectiveDealValue(l).usdEquivalent, 0);

    const activeOutreachLeads = [
      ...map.CONTACTED,
      ...map.HOT_ENGAGED,
      ...map.REPLIED,
      ...map.CALL_BOOKED,
    ];
    const hotClosingLeads = [...map.HOT_ENGAGED, ...map.REPLIED, ...map.CALL_BOOKED];

    return {
      grouped: map,
      lostLeads: lost,
      stats: {
        activePipelineUsd: sumUsd(activeOutreachLeads),
        activeCount: activeOutreachLeads.length,
        hotForecastUsd: sumUsd(hotClosingLeads),
        hotCount: hotClosingLeads.length,
        wonRevenueUsd: sumUsd(map.CLOSED_WON),
        wonCount: map.CLOSED_WON.length,
        totalLeads: leads.length,
      },
    };
  }, [leads]);

  const handleQuickStage = async (
    lead: LeadDTO,
    nextStage: DealStageOverride,
    setDefaultValueIfZero = false
  ) => {
    if (!onUpdateLeadCrm) return;
    setUpdatingId(lead.id);
    try {
      const updates: { dealStage: DealStageOverride; dealValue?: number } = {
        dealStage: nextStage,
      };
      if (setDefaultValueIfZero && (!lead.dealValue || lead.dealValue <= 0)) {
        updates.dealValue = getEffectiveDealValue(lead).localAmount;
      }
      await onUpdateLeadCrm(lead.id, updates);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-4 p-4 sm:p-5">
      {/* Revenue Forecast & Pipeline Summary Strip (USD-Normalized Portfolio Totals) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              Active Outreach Pipeline (USD Eq.)
            </span>
            <DollarSign className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-1 font-mono text-xl font-extrabold text-white">
            ${stats.activePipelineUsd.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {stats.activeCount} active deal{stats.activeCount === 1 ? "" : "s"} in motion (cards show local currency)
          </p>
        </div>

        <div className="rounded-xl border border-[#F97316]/30 bg-[#F97316]/[0.05] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#FB923C]">
              Hot &amp; Closing Forecast (USD Eq.)
            </span>
            <TrendingUp className="h-4 w-4 text-[#FB923C]" />
          </div>
          <p className="mt-1 font-mono text-xl font-extrabold text-white">
            ${stats.hotForecastUsd.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-orange-200/75">
            {stats.hotCount} prospect{stats.hotCount === 1 ? "" : "s"} engaged, replied, or booked
          </p>
        </div>

        <div className="rounded-xl border border-[#10B981]/35 bg-[#10B981]/[0.06] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
              Closed Won Revenue (USD Eq.)
            </span>
            <Trophy className="h-4 w-4 text-[#34D399]" />
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <p className="font-mono text-xl font-extrabold text-[#34D399]">
              ${stats.wonRevenueUsd.toLocaleString()}
            </p>
            {lostLeads.length > 0 && (
              <button
                type="button"
                onClick={() => setShowLost((v) => !v)}
                className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-400 hover:text-white"
              >
                {showLost ? "Hide" : "Show"} Lost/Opt-Out ({lostLeads.length})
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[11px] text-emerald-200/75">
            {stats.wonCount} deal{stats.wonCount === 1 ? "" : "s"} marked Closed Won
          </p>
        </div>
      </div>

      {/* 7-Column Horizontal Kanban Board */}
      <div className="flex gap-3.5 overflow-x-auto pb-3">
        {COLUMNS.map((col) => {
          const items = grouped[col.id];
          const colTotalUsd = items.reduce(
            (sum, l) => sum + getEffectiveDealValue(l).usdEquivalent,
            0
          );

          return (
            <div
              key={col.id}
              className={`flex w-[274px] shrink-0 flex-col rounded-2xl border ${col.borderAccent} bg-[#0B0B0F]`}
            >
              {/* Column Header */}
              <div className="border-b border-white/[0.06] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${col.accentDot}`} />
                    <h3 className="text-xs font-bold text-white">{col.label}</h3>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${col.badgeBg}`}>
                    {items.length}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] text-zinc-500">
                  ~${colTotalUsd.toLocaleString()} USD eq.
                </p>
              </div>

              {/* Column Cards */}
              <div className="flex max-h-[620px] flex-1 flex-col gap-2.5 overflow-y-auto p-2.5">
                {items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-white/[0.06] px-3 py-6 text-center text-[11px] text-zinc-600">
                    No deals here yet
                  </div>
                ) : (
                  items.map((lead) => {
                    const offer = OFFER_PROFILES[normalizeOfferTrack(lead.offerType)];
                    const country = resolveLeadCountry(lead.targetCountry, lead.city);
                    const inboxType = classifyEmailInboxType(
                      lead.extractedEmail,
                      lead.contactName
                    );
                    const localTime = getLeadLocalTimeInfo(lead.city, lead.targetCountry);
                    const val = getEffectiveDealValue(lead);
                    const isBusy = Boolean(busyLeadIds[lead.id]) || updatingId === lead.id;

                    return (
                      <div
                        key={lead.id}
                        className="group rounded-xl border border-white/[0.08] bg-[#14141B] p-3 transition hover:border-white/[0.18]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectLead(lead, "overview")}
                            className="line-clamp-2 text-left text-xs font-bold text-white transition hover:text-[#FB923C]"
                          >
                            {lead.businessName}
                          </button>
                          <span
                            title={
                              val.isExplicit
                                ? `Custom CRM Deal Value (${country.currencyCode})`
                                : `Estimated ${offer.shortBadge} value (${country.currencyCode})`
                            }
                            className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              val.isExplicit
                                ? "bg-emerald-500/15 text-[#34D399]"
                                : "bg-white/[0.05] text-zinc-400"
                            }`}
                          >
                            {val.isExplicit ? "" : "~"}
                            {val.currencySymbol}
                            {val.localAmount.toLocaleString()}
                          </span>
                        </div>

                        <p className="mt-1 truncate text-[11px] text-zinc-500">
                          {lead.category} · {lead.city}
                        </p>

                        {/* Offer + Country + Local Time + Inbox Type pills */}
                        <div className="mt-2 flex flex-wrap items-center gap-1">
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                              offer.id === "erp_system"
                                ? "border-amber-400/35 bg-amber-500/15 text-amber-300"
                                : offer.id === "ai_automation"
                                  ? "border-violet-400/35 bg-violet-500/15 text-violet-300"
                                  : offer.id === "client_portal"
                                    ? "border-sky-400/35 bg-sky-500/15 text-sky-300"
                                    : "border-white/10 bg-white/[0.04] text-zinc-400"
                            }`}
                          >
                            {offer.shortBadge} · {country.shortLabel}
                          </span>

                          <span
                            title={`${localTime.dayShort} ${localTime.formattedTime} (${localTime.timeZone})`}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                              localTime.isPrimeBusinessHours
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-white/[0.04] text-zinc-500"
                            }`}
                          >
                            <Clock className="h-2.5 w-2.5" />
                            <span>
                              {localTime.formattedTime} · {localTime.statusLabel}
                            </span>
                          </span>

                          {inboxType === "owner_direct" && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-[#34D399]">
                              <UserCheck className="h-2.5 w-2.5" />
                              <span>Direct</span>
                            </span>
                          )}
                        </div>

                        {/* Engagement & Signal Chips */}
                        {((lead.clickCount ?? 0) > 0 ||
                          (lead.openCount ?? 0) > 0 ||
                          lead.dealStage === "PROPOSAL_SENT" ||
                          lead.draftReplyBody) && (
                          <div className="mt-2 flex flex-wrap items-center gap-1">
                            {(lead.clickCount ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#F97316]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#FB923C]">
                                <MousePointerClick className="h-2.5 w-2.5" />
                                <span>Demo {lead.clickCount}x</span>
                              </span>
                            )}
                            {(lead.openCount ?? 0) > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-cyan-300">
                                <Flame className="h-2.5 w-2.5" />
                                <span>Opened {lead.openCount}x</span>
                              </span>
                            )}
                            {lead.dealStage === "PROPOSAL_SENT" && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-violet-300">
                                <FileText className="h-2.5 w-2.5" />
                                <span>Proposal</span>
                              </span>
                            )}
                            {lead.draftReplyBody && (
                              <button
                                type="button"
                                onClick={() => onInspectLead(lead, "thread")}
                                className="inline-flex items-center gap-1 rounded-full bg-violet-500/20 px-1.5 py-0.5 text-[9px] font-bold text-violet-200 hover:bg-violet-500/35"
                              >
                                <Sparkles className="h-2.5 w-2.5" />
                                <span>AI Draft</span>
                              </button>
                            )}
                          </div>
                        )}

                        {lead.privateNotes && (
                          <p className="mt-2 flex items-start gap-1 rounded-lg bg-[#0B0B0F] px-2 py-1 text-[10px] text-zinc-400">
                            <StickyNote className="mt-0.5 h-2.5 w-2.5 shrink-0 text-amber-400" />
                            <span className="line-clamp-2">{lead.privateNotes}</span>
                          </p>
                        )}

                        {/* Card Action Footer */}
                        <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-white/[0.06] pt-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onInspectLead(lead, "overview")}
                              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#0B0B0F] px-2 py-1 text-[10px] font-semibold text-zinc-300 hover:border-white/25 hover:text-white"
                            >
                              <Eye className="h-2.5 w-2.5" />
                              <span>Inspect</span>
                            </button>
                            {lead.demoUrl && (
                              <a
                                href={withAgencyPreviewParam(lead.demoUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open live demo preview (owner view — does not trigger client click alerts)"
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                              >
                                <span>Demo</span>
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </div>

                          {onUpdateLeadCrm && col.id !== "CLOSED_WON" && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleQuickStage(lead, "WON", true)}
                                title="Mark deal Closed Won"
                                className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/35 bg-[#10B981]/15 px-2 py-1 text-[10px] font-bold text-[#34D399] transition hover:bg-[#10B981]/25 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                <span>Won</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleQuickStage(lead, "LOST")}
                                title="Archive as Closed Lost"
                                className="rounded-md border border-white/10 bg-white/[0.03] p-1 text-zinc-500 transition hover:border-red-500/35 hover:text-red-300 disabled:opacity-50"
                              >
                                <XCircle className="h-3 w-3" />
                              </button>
                            </div>
                          )}

                          {onUpdateLeadCrm && col.id === "CLOSED_WON" && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleQuickStage(lead, "")}
                              title="Move back to auto-tracked pipeline stage"
                              className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-zinc-400 hover:text-white disabled:opacity-50"
                            >
                              <RotateCcw className="h-2.5 w-2.5" />
                              <span>Reopen</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Optional Lost / Bounced / Opted-Out Drawer */}
      {showLost && lostLeads.length > 0 && (
        <div className="rounded-2xl border border-red-500/20 bg-[#0B0B0F] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-red-300">
              Closed Lost, Bounced &amp; Opted-Out ({lostLeads.length})
            </h4>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {lostLeads.map((lead) => (
              <div
                key={lead.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#14141B] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onInspectLead(lead, "overview")}
                    className="truncate font-semibold text-zinc-300 hover:text-white"
                  >
                    {lead.businessName}
                  </button>
                  <p className="truncate text-[10px] text-zinc-500">
                    {lead.city}
                    {lead.emailStatus === "BOUNCED"
                      ? " · Bounced"
                      : lead.emailStatus === "UNSUBSCRIBED"
                        ? " · Opted Out"
                        : " · Lost"}
                  </p>
                </div>
                {onUpdateLeadCrm && lead.dealStage === "LOST" && (
                  <button
                    type="button"
                    onClick={() => void handleQuickStage(lead, "")}
                    className="shrink-0 rounded-md border border-white/10 px-2 py-1 text-[10px] font-semibold text-zinc-300 hover:bg-white/[0.06]"
                  >
                    Restore
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
