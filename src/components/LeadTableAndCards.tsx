"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Star,
  Globe,
  ExternalLink,
  Mail,
  Sparkles,
  Rocket,
  Send,
  MessageSquare,
  CalendarCheck2,
  Eye,
  LayoutGrid,
  List,
  Search,
  Clock,
  Loader2,
  Trash2,
  AlertCircle,
  Zap,
  Square,
  MousePointerClick,
  Copy,
  Check,
  Flame,
  RefreshCw,
  BarChart3,
  Download,
  Upload,
  Columns3,
  UserCheck,
  PlusCircle,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Ban,
  PauseCircle,
  AlertTriangle,
} from "lucide-react";
import {
  buildShortLinkedInDm,
  classifyEmailInboxType,
  normalizeOfferTrack,
  OFFER_PROFILES,
  resolveLeadCountry,
} from "@/lib/offer-country";
import { buildWhatsAppPitchUrl } from "@/lib/lead-quality";
import { getLeadLocalTimeInfo } from "@/lib/timezone";
import type { DealStageOverride, EmailStatus, LeadDTO } from "@/lib/types";
import { CampaignAnalyticsPanel, exportLeadsToCsv } from "./CampaignAnalyticsPanel";
import { DealPipelineBoard } from "./DealPipelineBoard";

const PAGE_SIZE = 50;

type SortMode = "newest" | "gold_score" | "engaged" | "rating" | "deal_value" | "prime_time";

function withPreviewParam(url: string): string {
  try {
    const base =
      typeof window !== "undefined" ? window.location.origin : "https://leadforge.local";
    const parsed = new URL(url, base);
    parsed.searchParams.set("preview", "1");
    return url.startsWith("/") ? `${parsed.pathname}${parsed.search}${parsed.hash}` : parsed.toString();
  } catch {
    return url.includes("?") ? `${url}&preview=1` : `${url}?preview=1`;
  }
}

interface LeadTableAndCardsProps {
  leads: LeadDTO[];
  isLoading: boolean;
  isScraping: boolean;
  busyLeadIds: Record<string, string>;
  dueFollowUps: number;
  demoHostingMode?: "built_in" | "vercel_api";
  isRunningCron: boolean;
  isSyncingReplies: boolean;
  isAutoRunning: boolean;
  autoProgress: { done: number; total: number; currentName: string } | null;
  selectedStageFilter: number | null;
  onInspectLead: (lead: LeadDTO, initialTab?: "overview" | "website" | "thread") => void;
  onBuildLead: (leadId: string) => Promise<void>;
  onDeployLead: (leadId: string) => Promise<void>;
  onSendOutreach: (leadId: string) => Promise<void>;
  onSendNextStep: (leadId: string) => Promise<void>;
  onDeleteLead: (leadId: string) => Promise<void>;
  onBulkDeleteLeads?: (leadIds: string[]) => Promise<void>;
  onRunFollowUpCron: () => Promise<void>;
  onSyncReplies: () => Promise<void>;
  onFollowUpHotOpeners: () => Promise<void>;
  onRunFullAutopilot: () => Promise<void>;
  onStopAutopilot: () => void;
  onOpenCsvImport?: () => void;
  onOpenAddLead?: () => void;
  onUpdateLeadCrm?: (
    leadId: string,
    updates: {
      dealValue?: number;
      dealStage?: DealStageOverride;
      privateNotes?: string | null;
    }
  ) => Promise<void>;
}

function WebsiteStatusBadge({ status }: { status: LeadDTO["websiteStatus"] }) {
  if (status === "NO_WEBSITE") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F97316]/35 bg-[#F97316]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#FB923C]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F97316]" />
        No Website
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
      Needs Redesign
    </span>
  );
}

export function EmailStatusBadge({
  status,
  paused = false,
}: {
  status: EmailStatus;
  paused?: boolean;
}) {
  const pausedPill = paused && (status === "EMAILED" || status === "FOLLOW_UP_SENT") && (
    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
      <PauseCircle className="h-2.5 w-2.5" />
      Paused
    </span>
  );

  switch (status) {
    case "MEETING_BOOKED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/40 bg-[#10B981]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399] shadow-emerald-glow">
          <CalendarCheck2 className="h-3 w-3" />
          Meeting Booked
        </span>
      );
    case "REPLIED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/35 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-300">
          <MessageSquare className="h-3 w-3" />
          Replied
        </span>
      );
    case "BOUNCED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-red-300">
          <AlertTriangle className="h-3 w-3" />
          Bounced
        </span>
      );
    case "UNSUBSCRIBED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
          <Ban className="h-3 w-3" />
          Opted Out
        </span>
      );
    case "FOLLOW_UP_SENT":
      return (
        <span className="inline-flex flex-wrap items-center gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
            <Clock className="h-3 w-3" />
            Follow-up Sent
          </span>
          {pausedPill}
        </span>
      );
    case "EMAILED":
      return (
        <span className="inline-flex flex-wrap items-center gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300">
            <Mail className="h-3 w-3" />
            Sent
          </span>
          {pausedPill}
        </span>
      );
    case "NOT_SENT":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
          Not Sent
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
          {String(status || "Unknown").replace(/_/g, " ")}
        </span>
      );
  }
}

function SkeletonRows() {
  return (
    <div className="divide-y divide-white/[0.06]">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="grid grid-cols-12 items-center gap-4 px-5 py-4">
          <div className="col-span-3 space-y-2">
            <div className="skeleton-shimmer h-4 w-40 rounded-md" />
            <div className="skeleton-shimmer h-3 w-28 rounded-md" />
          </div>
          <div className="col-span-2">
            <div className="skeleton-shimmer h-4 w-24 rounded-md" />
          </div>
          <div className="col-span-2">
            <div className="skeleton-shimmer h-5 w-24 rounded-full" />
          </div>
          <div className="col-span-2">
            <div className="skeleton-shimmer h-7 w-28 rounded-lg" />
          </div>
          <div className="col-span-3 flex justify-end gap-2">
            <div className="skeleton-shimmer h-8 w-24 rounded-lg" />
            <div className="skeleton-shimmer h-8 w-16 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

function isHotOpenerLead(l: LeadDTO): boolean {
  return (
    (l.openCount ?? 0) > 0 &&
    !l.replied &&
    !l.sequencePaused &&
    l.emailStatus !== "REPLIED" &&
    l.emailStatus !== "MEETING_BOOKED" &&
    l.emailStatus !== "BOUNCED" &&
    l.emailStatus !== "UNSUBSCRIBED" &&
    l.sequenceStep >= 1 &&
    l.sequenceStep < 4 &&
    Boolean(l.extractedEmail) &&
    Boolean(l.demoUrl)
  );
}

function isRepliedLead(l: LeadDTO): boolean {
  return (
    l.emailStatus !== "BOUNCED" &&
    l.emailStatus !== "UNSUBSCRIBED" &&
    (l.replied || l.emailStatus === "REPLIED" || l.emailStatus === "MEETING_BOOKED")
  );
}

export function LeadTableAndCards({
  leads,
  isLoading,
  isScraping,
  busyLeadIds,
  dueFollowUps,
  demoHostingMode = "built_in",
  isRunningCron,
  isSyncingReplies,
  isAutoRunning,
  autoProgress,
  selectedStageFilter,
  onInspectLead,
  onBuildLead,
  onDeployLead,
  onSendOutreach,
  onSendNextStep,
  onDeleteLead,
  onBulkDeleteLeads,
  onRunFollowUpCron,
  onSyncReplies,
  onFollowUpHotOpeners,
  onRunFullAutopilot,
  onStopAutopilot,
  onOpenCsvImport,
  onOpenAddLead,
  onUpdateLeadCrm,
}: LeadTableAndCardsProps) {
  const [viewMode, setViewMode] = useState<"table" | "cards" | "pipeline">("table");
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [copiedDmLeadId, setCopiedDmLeadId] = useState<string | null>(null);
  const [copiedDmLen, setCopiedDmLen] = useState<number>(0);

  // Prune selection when leads change
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const existing = new Set(leads.map((l) => l.id));
      let changed = false;
      const next = new Set<string>();
      for (const id of prev) {
        if (existing.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [leads]);

  // Reset pagination on filter/search/sort changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, selectedStageFilter, sortMode]);

  const handleCopyLinkedInDm = async (lead: LeadDTO) => {
    const dm = buildShortLinkedInDm({
      businessName: lead.businessName,
      contactName: lead.contactName,
      demoUrl: lead.demoUrl,
      offerType: lead.offerType,
      targetCountry: lead.targetCountry,
      city: lead.city,
      maxChars: 200,
    });
    try {
      await navigator.clipboard.writeText(dm);
      setCopiedDmLeadId(lead.id);
      setCopiedDmLen(dm.length);
      setTimeout(() => setCopiedDmLeadId(null), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleConfirmDeleteSingle = (lead: LeadDTO) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Remove "${lead.businessName}" from your pipeline? This cannot be undone.`)
    ) {
      return;
    }
    void onDeleteLead(lead.id);
  };

  const counts = useMemo(() => {
    let noWebsite = 0;
    let needsRedesign = 0;
    let demoLive = 0;
    let hotOpeners = 0;
    let opened = 0;
    let clicked = 0;
    let replied = 0;
    let booked = 0;
    let bouncedUnsub = 0;
    let pendingAuto = 0;
    let goldLeads = 0;

    for (const l of leads) {
      const isBuilt = Boolean(l.hasGeneratedHtml || l.generatedHtml);
      if (l.websiteStatus === "NO_WEBSITE") noWebsite++;
      else needsRedesign++;
      if (l.demoUrl) demoLive++;
      if (isHotOpenerLead(l)) hotOpeners++;
      if ((l.openCount ?? 0) > 0) opened++;
      if ((l.clickCount ?? 0) > 0) clicked++;
      if (isRepliedLead(l)) replied++;
      if (l.emailStatus === "MEETING_BOOKED") booked++;
      if (l.emailStatus === "BOUNCED" || l.emailStatus === "UNSUBSCRIBED") bouncedUnsub++;
      if ((l.leadScore ?? 0) >= 75) goldLeads++;
      if (
        Boolean(l.extractedEmail) &&
        !l.sequencePaused &&
        l.emailStatus !== "BOUNCED" &&
        l.emailStatus !== "UNSUBSCRIBED" &&
        (!isBuilt || !l.demoUrl || l.emailStatus === "NOT_SENT")
      ) {
        pendingAuto++;
      }
    }

    return {
      noWebsite,
      needsRedesign,
      demoLive,
      hotOpeners,
      opened,
      clicked,
      replied,
      booked,
      bouncedUnsub,
      pendingAuto,
      goldLeads,
    };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leads.filter((lead) => {
      const isBuilt = Boolean(lead.hasGeneratedHtml || lead.generatedHtml);

      if (selectedStageFilter !== null) {
        if (selectedStageFilter === 2 && lead.pipelineStage < 2) return false;
        else if (selectedStageFilter === 3 && !lead.aiAudit) return false;
        else if (selectedStageFilter === 4 && !isBuilt) return false;
        else if (selectedStageFilter === 5 && !lead.demoUrl) return false;
        else if (selectedStageFilter === 6 && lead.emailStatus === "NOT_SENT") return false;
        else if (selectedStageFilter === 7 && !isRepliedLead(lead)) return false;
        else if (
          selectedStageFilter === 8 &&
          lead.emailStatus !== "FOLLOW_UP_SENT" &&
          lead.emailStatus !== "MEETING_BOOKED"
        )
          return false;
      }

      if (statusFilter === "GOLD_LEADS" && (lead.leadScore ?? 0) < 75) return false;
      if (statusFilter === "NO_WEBSITE" && lead.websiteStatus !== "NO_WEBSITE") return false;
      if (statusFilter === "NEEDS_REDESIGN" && lead.websiteStatus !== "NEEDS_REDESIGN") return false;
      if (statusFilter === "DEMO_LIVE" && !lead.demoUrl) return false;
      if (statusFilter === "OPENED" && (lead.openCount ?? 0) === 0) return false;
      if (statusFilter === "HOT_OPENERS" && !isHotOpenerLead(lead)) return false;
      if (statusFilter === "CLICKED" && (lead.clickCount ?? 0) === 0) return false;
      if (statusFilter === "EMAILED" && lead.emailStatus !== "EMAILED") return false;
      if (statusFilter === "REPLIED" && !isRepliedLead(lead)) return false;
      if (statusFilter === "MEETING_BOOKED" && lead.emailStatus !== "MEETING_BOOKED") return false;
      if (
        statusFilter === "BOUNCED_UNSUB" &&
        lead.emailStatus !== "BOUNCED" &&
        lead.emailStatus !== "UNSUBSCRIBED"
      )
        return false;

      if (q) {
        const hay =
          `${lead.businessName} ${lead.category} ${lead.city} ${lead.extractedEmail ?? ""} ${lead.contactName ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [leads, selectedStageFilter, statusFilter, searchQuery]);

  const sortedLeads = useMemo(() => {
    if (sortMode === "newest") return filteredLeads;
    const copy = [...filteredLeads];
    if (sortMode === "gold_score") {
      copy.sort((a, b) => (b.leadScore ?? 0) - (a.leadScore ?? 0));
    } else if (sortMode === "rating") {
      copy.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    } else if (sortMode === "engaged") {
      const score = (l: LeadDTO) =>
        (l.emailStatus === "MEETING_BOOKED" ? 1000 : 0) +
        (isRepliedLead(l) ? 500 : 0) +
        (l.clickCount ?? 0) * 50 +
        (l.openCount ?? 0) * 10;
      copy.sort((a, b) => score(b) - score(a));
    } else if (sortMode === "deal_value") {
      copy.sort((a, b) => (b.dealValue ?? 0) - (a.dealValue ?? 0));
    } else if (sortMode === "prime_time") {
      copy.sort((a, b) => {
        const aPrime = getLeadLocalTimeInfo(a.city, a.targetCountry).isPrimeBusinessHours ? 1 : 0;
        const bPrime = getLeadLocalTimeInfo(b.city, b.targetCountry).isPrimeBusinessHours ? 1 : 0;
        return bPrime - aPrime;
      });
    }
    return copy;
  }, [filteredLeads, sortMode]);

  const totalPages = Math.max(1, Math.ceil(sortedLeads.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedLeads = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return sortedLeads.slice(start, start + PAGE_SIZE);
  }, [sortedLeads, safePage]);

  const allPagedSelected =
    pagedLeads.length > 0 && pagedLeads.every((l) => selectedIds.has(l.id));

  const toggleSelectAllPaged = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPagedSelected) {
        for (const l of pagedLeads) next.delete(l.id);
      } else {
        for (const l of pagedLeads) next.add(l.id);
      }
      return next;
    });
  };

  const toggleSelectOne = (leadId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(leadId)) next.delete(leadId);
      else next.add(leadId);
      return next;
    });
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0 || !onBulkDeleteLeads) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete ${selectedIds.size} selected lead${selectedIds.size === 1 ? "" : "s"} permanently?`
      )
    ) {
      return;
    }
    setIsBulkDeleting(true);
    try {
      await onBulkDeleteLeads(Array.from(selectedIds));
      setSelectedIds(new Set());
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const selectedLeadsList = useMemo(
    () => leads.filter((l) => selectedIds.has(l.id)),
    [leads, selectedIds]
  );

  const demoFilterLabel = demoHostingMode === "vercel_api" ? "Live on Vercel" : "Demo Live";

  const renderNextActionButton = (lead: LeadDTO) => {
    const busyLabel = busyLeadIds[lead.id];
    const isBuilt = Boolean(lead.hasGeneratedHtml || lead.generatedHtml || lead.demoUrl);

    if (busyLabel) {
      return (
        <button
          type="button"
          disabled
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#F97316]/35 bg-[#F97316]/15 px-3 py-1.5 text-xs font-semibold text-[#FB923C]"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>{busyLabel}</span>
        </button>
      );
    }

    if (!isBuilt) {
      return (
        <button
          type="button"
          onClick={() => onBuildLead(lead.id)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-500"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>AI Build</span>
        </button>
      );
    }

    if (!lead.demoUrl) {
      return (
        <button
          type="button"
          onClick={() => onDeployLead(lead.id)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500"
        >
          <Rocket className="h-3.5 w-3.5" />
          <span>Publish Demo</span>
        </button>
      );
    }

    if (lead.emailStatus === "NOT_SENT") {
      return (
        <button
          type="button"
          onClick={() => onSendOutreach(lead.id)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send Pitch</span>
        </button>
      );
    }

    const canSendNextStep =
      !lead.replied &&
      !lead.sequencePaused &&
      lead.emailStatus !== "REPLIED" &&
      lead.emailStatus !== "MEETING_BOOKED" &&
      lead.emailStatus !== "BOUNCED" &&
      lead.emailStatus !== "UNSUBSCRIBED" &&
      Boolean(lead.extractedEmail) &&
      Boolean(lead.demoUrl) &&
      lead.sequenceStep >= 1 &&
      lead.sequenceStep < 4;

    return (
      <div className="flex items-center gap-1.5">
        {canSendNextStep && (
          <button
            type="button"
            onClick={() => onSendNextStep(lead.id)}
            title={`Send threaded Re: follow-up Step ${lead.sequenceStep + 1}/4`}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
          >
            <Send className="h-3 w-3" />
            <span>Step {lead.sequenceStep + 1}/4</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => onInspectLead(lead, "thread")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#F97316]/40 hover:text-white"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[#F97316]" />
          <span>Thread ({lead.emails.length})</span>
        </button>
      </div>
    );
  };

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] shadow-card-subtle">
      {/* Toolbar Header */}
      <div className="flex flex-col gap-3 border-b border-white/[0.07] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Live Leads &amp; Acquisition Pipeline</h2>
            <p className="text-xs text-zinc-400">
              Real businesses stream in live as discovery, AI audits, live demo publishing, and
              inbound replies occur.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAutoRunning ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-[#F97316]/50 bg-[#F97316]/15 px-3 py-1.5 text-xs font-semibold text-orange-100">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FB923C]" />
                <span className="max-w-[230px] truncate">
                  Autopilot {autoProgress ? `${autoProgress.done}/${autoProgress.total}` : "..."}
                  {autoProgress?.currentName ? ` · ${autoProgress.currentName}` : ""}
                </span>
                <button
                  type="button"
                  onClick={onStopAutopilot}
                  className="ml-1 inline-flex items-center gap-1 rounded-lg bg-red-500/20 px-2 py-1 text-[11px] font-bold text-red-300 transition hover:bg-red-500/35"
                >
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            ) : (
              counts.pendingAuto > 0 && (
                <button
                  type="button"
                  onClick={onRunFullAutopilot}
                  disabled={isScraping}
                  title="Automatically run AI Analysis, Build Website, Publish Live Demo, and Send Outreach Email for all pending leads"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F97316] to-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-amber-glow transition hover:brightness-110 disabled:opacity-50"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Run Full Autopilot ({counts.pendingAuto} pending)</span>
                </button>
              )
            )}

            {counts.hotOpeners > 0 && !isAutoRunning && (
              <button
                type="button"
                onClick={onFollowUpHotOpeners}
                disabled={isScraping || isRunningCron}
                title="Send threaded Re: follow-ups to prospects who opened your email but haven't replied yet"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Flame className="h-3.5 w-3.5 text-[#FB923C]" />
                <span>Follow Up Hot Openers ({counts.hotOpeners})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSyncReplies}
              disabled={isSyncingReplies}
              title="Scan Hostinger/IMAP Inbox for live client replies and generate AI reply drafts"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-50"
            >
              {isSyncingReplies ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Sync Replies</span>
            </button>

            <button
              type="button"
              onClick={onRunFollowUpCron}
              disabled={isRunningCron}
              title="Run 4-step sequence sweep + inbox reply sync"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
            >
              {isRunningCron ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              <span>Run Sequence Sweep</span>
              {dueFollowUps > 0 && (
                <span className="rounded-full bg-[#10B981] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0B0B0F]">
                  {dueFollowUps} due
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowAnalytics((v) => !v)}
              title="View Niche Winner & Funnel Analytics"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                showAnalytics
                  ? "border-[#F97316]/50 bg-[#F97316]/20 text-[#FB923C]"
                  : "border-white/10 bg-white/[0.04] text-zinc-200 hover:border-white/25"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Analytics</span>
            </button>

            {onOpenAddLead && (
              <button
                type="button"
                onClick={onOpenAddLead}
                title="Add a single referral, LinkedIn contact, or manual prospect"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#F97316]/35 bg-[#F97316]/15 px-3 py-2 text-xs font-semibold text-orange-200 transition hover:bg-[#F97316]/25"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Add Lead</span>
              </button>
            )}

            {onOpenCsvImport && (
              <button
                type="button"
                onClick={onOpenCsvImport}
                title="Import leads from Apollo, LinkedIn Sales Navigator, or Excel CSV"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import CSV</span>
              </button>
            )}

            {leads.length > 0 && (
              <button
                type="button"
                onClick={() => exportLeadsToCsv(sortedLeads)}
                title="Export visible leads to CSV / Excel"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/25"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills Row + Search / Sort / View Controls Row */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: `All (${leads.length})` },
              { id: "GOLD_LEADS", label: `★ Gold 75+ (${counts.goldLeads})` },
              { id: "NO_WEBSITE", label: `No Website (${counts.noWebsite})` },
              { id: "NEEDS_REDESIGN", label: `Needs Redesign (${counts.needsRedesign})` },
              { id: "DEMO_LIVE", label: `${demoFilterLabel} (${counts.demoLive})` },
              { id: "HOT_OPENERS", label: `Hot Openers (${counts.hotOpeners})` },
              { id: "OPENED", label: `Opened (${counts.opened})` },
              { id: "CLICKED", label: `Clicked (${counts.clicked})` },
              { id: "REPLIED", label: `Replied (${counts.replied})` },
              { id: "MEETING_BOOKED", label: `Booked (${counts.booked})` },
              ...(counts.bouncedUnsub > 0
                ? [{ id: "BOUNCED_UNSUB", label: `Bounced / Opt-Out (${counts.bouncedUnsub})` }]
                : []),
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === tab.id
                    ? "bg-[#F97316]/20 text-[#FB923C] ring-1 ring-[#F97316]/40"
                    : "bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/[0.06] pt-3">
            <div className="relative min-w-[210px] flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search business, city, email..."
                className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#0B0B0F] pl-8 pr-3 text-xs text-white placeholder-zinc-500 focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <ArrowUpDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sort leads"
                  className="h-9 rounded-xl border border-white/[0.08] bg-[#0B0B0F] pl-8 pr-3 text-xs font-medium text-zinc-200 focus:border-[#F97316] focus:outline-none"
                >
                  <option value="newest">Sort: Newest</option>
                  <option value="gold_score">Sort: Gold Score (Best First)</option>
                  <option value="engaged">Sort: Most Engaged</option>
                  <option value="prime_time">Sort: Prime Hours First</option>
                  <option value="rating">Sort: Highest Rating</option>
                  <option value="deal_value">Sort: Deal Value</option>
                </select>
              </div>

              <div className="flex rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  aria-label="Table view"
                  title="Table view"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    viewMode === "table"
                      ? "bg-white/[0.1] text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  <span>Table</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  aria-label="Card view"
                  title="Card view"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    viewMode === "cards"
                      ? "bg-white/[0.1] text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Cards</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("pipeline")}
                  aria-label="Pipeline Kanban CRM view"
                  title="Visual Deal Pipeline Kanban CRM"
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                    viewMode === "pipeline"
                      ? "bg-[#F97316]/20 text-[#FB923C] ring-1 ring-[#F97316]/40"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  <span>Pipeline</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Selection Bar */}
        {selectedIds.size > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F97316]/35 bg-[#F97316]/10 px-3.5 py-2 text-xs">
            <span className="font-semibold text-orange-100">
              {selectedIds.size} lead{selectedIds.size === 1 ? "" : "s"} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportLeadsToCsv(selectedLeadsList)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#14141B] px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:text-white"
              >
                <Download className="h-3 w-3" />
                <span>Export Selected</span>
              </button>
              {onBulkDeleteLeads && (
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={() => void handleBulkDelete()}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-500/40 bg-red-500/20 px-2.5 py-1 text-[11px] font-bold text-red-200 hover:bg-red-500/30 disabled:opacity-50"
                >
                  {isBulkDeleting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                  <span>Delete Selected</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedIds(new Set())}
                className="rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Analytics Drawer */}
      {showAnalytics && leads.length > 0 && (
        <CampaignAnalyticsPanel leads={leads} onSelectQuery={(q) => setSearchQuery(q)} />
      )}

      {(isLoading || (isScraping && sortedLeads.length === 0)) && <SkeletonRows />}

      {/* Empty State */}
      {!isLoading && !isScraping && sortedLeads.length === 0 && (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F97316]/30 bg-[#F97316]/10 text-[#F97316]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-white">
            {leads.length === 0 ? "No Live Leads Yet" : "No Matching Leads"}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
            {leads.length === 0
              ? 'Enter a Business Category and City in the Lead Finder Control Panel above and click "GENERATE LEADS", import a CSV, or click "Add Lead".'
              : "Try clearing your search query or status filter to view all live leads."}
          </p>
        </div>
      )}

      {/* TABLE VIEW */}
      {!isLoading && pagedLeads.length > 0 && viewMode === "table" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-left">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#101016] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="w-9 pl-3 pr-1 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all visible leads"
                    checked={allPagedSelected}
                    onChange={toggleSelectAllPaged}
                    className="h-3.5 w-3.5 rounded accent-[#F97316]"
                  />
                </th>
                <th className="px-2.5 py-3">Business &amp; Location</th>
                <th className="px-2.5 py-3">Rating</th>
                <th className="px-2.5 py-3">Extracted Email</th>
                <th className="px-2.5 py-3">Website</th>
                <th className="px-2.5 py-3">Live Demo</th>
                <th className="px-2.5 py-3">Email Status</th>
                <th className="pl-2.5 pr-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {pagedLeads.map((lead) => {
                const isBuilt = Boolean(lead.hasGeneratedHtml || lead.generatedHtml);
                const offer = OFFER_PROFILES[normalizeOfferTrack(lead.offerType)];
                const country = resolveLeadCountry(lead.targetCountry, lead.city);
                const localTime = getLeadLocalTimeInfo(lead.city, lead.targetCountry);

                return (
                  <tr
                    key={lead.id}
                    className={`group transition hover:bg-white/[0.02] ${
                      selectedIds.has(lead.id) ? "bg-[#F97316]/[0.04]" : ""
                    }`}
                  >
                    <td className="w-9 pl-3 pr-1 py-4">
                      <input
                        type="checkbox"
                        aria-label={`Select ${lead.businessName}`}
                        checked={selectedIds.has(lead.id)}
                        onChange={() => toggleSelectOne(lead.id)}
                        className="h-3.5 w-3.5 rounded accent-[#F97316]"
                      />
                    </td>

                    {/* Business */}
                    <td className="max-w-[260px] px-2.5 py-4">
                      <div className="flex flex-col">
                        <button
                          type="button"
                          onClick={() => onInspectLead(lead, "overview")}
                          className="text-left font-semibold text-zinc-100 transition hover:text-[#FB923C]"
                        >
                          {lead.businessName}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                          <span>
                            {lead.category} · {lead.city}
                          </span>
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
                            title={`Client local time: ${localTime.dayShort} ${localTime.formattedTime} (${localTime.timeZone})`}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[9px] font-semibold ${
                              localTime.isPrimeBusinessHours
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                : "border-white/[0.08] bg-white/[0.03] text-zinc-500"
                            }`}
                          >
                            <Clock className="h-2.5 w-2.5" />
                            <span>
                              {localTime.formattedTime} · {localTime.statusLabel}
                            </span>
                          </span>
                          {lead.dealStage === "WON" && (
                            <span className="rounded border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#34D399]">
                              Won
                              {lead.dealValue
                                ? ` ${country.currencySymbol}${lead.dealValue.toLocaleString()}`
                                : ""}
                            </span>
                          )}
                          {(lead.leadScore ?? 0) > 0 && (
                            <span
                              title="Gold Lead Quality Score (0–100) based on email quality, MX health, phone, website need & reviews"
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                (lead.leadScore ?? 0) >= 75
                                  ? "border-amber-400/45 bg-amber-500/15 text-amber-300"
                                  : (lead.leadScore ?? 0) >= 55
                                    ? "border-sky-400/30 bg-sky-500/10 text-sky-300"
                                    : "border-white/10 bg-white/[0.04] text-zinc-400"
                              }`}
                            >
                              {(lead.leadScore ?? 0) >= 75 ? "★ " : ""}
                              {lead.leadScore} Score
                            </span>
                          )}
                          {lead.demoQa && (
                            <span
                              title={
                                lead.demoQa.warnings.length > 0
                                  ? `QA Warnings: ${lead.demoQa.warnings.join(" | ")}`
                                  : "Passed Automated Visual & DOM QA"
                              }
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                lead.demoQa.passed
                                  ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-300"
                                  : "border-rose-400/40 bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              QA {lead.demoQa.score}
                            </span>
                          )}
                        </div>
                        {(lead.phone || lead.facebookUrl || lead.instagramUrl) && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {(() => {
                              const waUrl = buildWhatsAppPitchUrl({
                                phone: lead.phone,
                                businessName: lead.businessName,
                                contactName: lead.contactName,
                                city: lead.city,
                                demoUrl: lead.demoUrl,
                                targetCountry: lead.targetCountry,
                              });
                              if (!waUrl) return null;
                              return (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`1-Click WhatsApp pitch to ${lead.phone}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                >
                                  <span>WA Pitch</span>
                                </a>
                              );
                            })()}
                            {lead.facebookUrl && (
                              <a
                                href={lead.facebookUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open business Facebook page"
                                className="inline-flex items-center rounded-md border border-blue-500/35 bg-blue-500/12 px-1.5 py-0.5 text-[10px] font-bold text-blue-300 hover:bg-blue-500/25"
                              >
                                FB
                              </a>
                            )}
                            {lead.instagramUrl && (
                              <a
                                href={lead.instagramUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open business Instagram profile"
                                className="inline-flex items-center rounded-md border border-pink-500/35 bg-pink-500/12 px-1.5 py-0.5 text-[10px] font-bold text-pink-300 hover:bg-pink-500/25"
                              >
                                IG
                              </a>
                            )}
                          </div>
                        )}
                        {(lead.contactName || lead.linkedinUrl) && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {lead.linkedinUrl ? (
                              <>
                                <a
                                  href={lead.linkedinUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#0A66C2]/40 bg-[#0A66C2]/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 transition hover:bg-[#0A66C2]/30"
                                >
                                  <span className="font-bold">in</span>
                                  <span className="max-w-[155px] truncate">
                                    {lead.contactName || "LinkedIn Profile"}
                                    {lead.contactTitle ? ` · ${lead.contactTitle}` : ""}
                                  </span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyLinkedInDm(lead)}
                                  title="Copy short human LinkedIn DM for multi-channel double-touch"
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 transition hover:border-sky-400/40 hover:text-white"
                                >
                                  {copiedDmLeadId === lead.id ? (
                                    <>
                                      <Check className="h-2.5 w-2.5 text-[#34D399]" />
                                      <span className="text-[#34D399]">
                                        Copied ({copiedDmLen}/200)
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-2.5 w-2.5" />
                                      <span>Copy DM (&le;200)</span>
                                    </>
                                  )}
                                </button>
                              </>
                            ) : (
                              <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                                {lead.contactName}
                              </span>
                            )}
                          </div>
                        )}
                        {lead.existingWebsite && (
                          <a
                            href={lead.existingWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-zinc-500 hover:text-zinc-300"
                          >
                            <Globe className="h-3 w-3" />
                            <span className="max-w-[190px] truncate">
                              {lead.existingWebsite.replace(/^https?:\/\//, "")}
                            </span>
                          </a>
                        )}
                      </div>
                    </td>

                    {/* Rating & Reviews */}
                    <td className="px-2.5 py-4">
                      {lead.rating > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <Star className="h-3.5 w-3.5 fill-[#F97316] text-[#F97316]" />
                          <span className="font-mono text-xs font-bold text-white">
                            {lead.rating.toFixed(1)}
                          </span>
                          <span className="text-xs text-zinc-500">
                            ({lead.reviewCount.toLocaleString()})
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono text-[11px] text-zinc-500">
                          {lead.sourceProvider === "linkedin_serper"
                            ? "LinkedIn Live"
                            : lead.sourceProvider === "openstreetmap"
                              ? "OSM Live"
                              : lead.sourceProvider === "manual"
                                ? "Manual"
                                : "No rating"}
                        </span>
                      )}
                      {lead.aiAudit && (
                        <span className="mt-1 inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                          Audit {lead.aiAudit.opportunityScore}/100
                        </span>
                      )}
                    </td>

                    {/* Extracted Email */}
                    <td className="px-2.5 py-4">
                      {lead.extractedEmail ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="max-w-[170px] truncate font-mono text-xs text-zinc-200">
                            {lead.extractedEmail}
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {(() => {
                              const inboxType = classifyEmailInboxType(
                                lead.extractedEmail,
                                lead.contactName
                              );
                              if (inboxType === "owner_direct") {
                                return (
                                  <span
                                    title="Personal/direct owner inbox — highest reply rate"
                                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-[#34D399]"
                                  >
                                    <UserCheck className="h-2.5 w-2.5" />
                                    <span>Owner Direct</span>
                                  </span>
                                );
                              }
                              if (inboxType === "generic_role") {
                                return (
                                  <span
                                    title="Shared role inbox (info@/sales@) — lower reply rate than direct owner email"
                                    className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[9px] font-semibold text-zinc-400"
                                  >
                                    Generic Inbox
                                  </span>
                                );
                              }
                              return null;
                            })()}
                            {lead.mxValid === false && (
                              <span
                                title="Domain has no live MX mail server — sending here would hard-bounce"
                                className="inline-flex items-center gap-1 rounded-full border border-red-500/45 bg-red-500/15 px-1.5 py-0.5 text-[9px] font-bold text-red-300"
                              >
                                <AlertTriangle className="h-2.5 w-2.5" />
                                <span>Bad MX</span>
                              </span>
                            )}
                            {lead.emailSource && (
                              <span className="text-[10px] text-zinc-500">
                                via {lead.emailSource.replace(/_/g, " ")}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onInspectLead(lead, "overview")}
                          className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
                        >
                          <AlertCircle className="h-3 w-3" />
                          <span>Add Email</span>
                        </button>
                      )}
                    </td>

                    {/* Website Status */}
                    <td className="px-2.5 py-4">
                      <WebsiteStatusBadge status={lead.websiteStatus} />
                    </td>

                    {/* Generated Live Demo URL */}
                    <td className="px-2.5 py-4">
                      {lead.demoUrl ? (
                        <div className="flex flex-col items-start gap-1">
                          <a
                            href={withPreviewParam(lead.demoUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Opens with ?preview=1 so your own view does not count as a client visit"
                            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-xs font-semibold text-[#34D399] transition hover:bg-[#10B981]/20"
                          >
                            <span>Open Live Site</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          <span className="max-w-[140px] truncate font-mono text-[10px] text-zinc-500">
                            {lead.demoUrl.replace(/^https?:\/\//, "")}
                          </span>
                        </div>
                      ) : isBuilt ? (
                        <button
                          type="button"
                          onClick={() => onInspectLead(lead, "website")}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Built — Ready to Publish</span>
                        </button>
                      ) : (
                        <span className="text-xs text-zinc-600">Not built yet</span>
                      )}
                    </td>

                    {/* Email Status */}
                    <td className="px-2.5 py-4">
                      <div className="flex flex-col items-start gap-1">
                        <div className="flex flex-wrap items-center gap-1">
                          <EmailStatusBadge
                            status={lead.emailStatus}
                            paused={Boolean(lead.sequencePaused)}
                          />
                          {lead.sequenceStep > 0 && (
                            <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                              Step {lead.sequenceStep}/4
                            </span>
                          )}
                        </div>
                        {lead.draftReplyBody && (
                          <button
                            type="button"
                            onClick={() => onInspectLead(lead, "thread")}
                            className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200 hover:bg-violet-500/30"
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>AI Draft Ready</span>
                          </button>
                        )}
                        {(lead.openCount ?? 0) > 0 && (
                          <span
                            title={
                              lead.lastOpenedAt
                                ? `Opened ${lead.openCount}x · Last opened ${new Date(lead.lastOpenedAt).toLocaleString()}`
                                : `Opened ${lead.openCount}x`
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300"
                          >
                            <Eye className="h-2.5 w-2.5" />
                            <span>Opened {lead.openCount}x</span>
                          </span>
                        )}
                        {(lead.clickCount ?? 0) > 0 && (
                          <span
                            title={
                              lead.lastClickedAt
                                ? `Demo visited ${lead.clickCount}x · Last visited ${new Date(lead.lastClickedAt).toLocaleString()}`
                                : `Demo visited ${lead.clickCount}x`
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-[#F97316]/45 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#FB923C]"
                          >
                            <MousePointerClick className="h-2.5 w-2.5" />
                            <span>Demo Visited {lead.clickCount}x</span>
                          </span>
                        )}
                        {!lead.replied &&
                          !lead.sequencePaused &&
                          (lead.emailStatus === "EMAILED" || lead.emailStatus === "FOLLOW_UP_SENT") &&
                          lead.sequenceStep < 4 &&
                          lead.followUpDueAt && (
                            <span className="font-mono text-[10px] text-zinc-500">
                              {new Date(lead.followUpDueAt).getTime() <= Date.now()
                                ? `Step ${lead.sequenceStep + 1}/4 due`
                                : `Next touch ${new Date(lead.followUpDueAt).toLocaleDateString()}`}
                            </span>
                          )}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="pl-2.5 pr-4 py-4">
                      <div className="flex items-center justify-end gap-2">
                        {renderNextActionButton(lead)}
                        <button
                          type="button"
                          onClick={() => onInspectLead(lead, "overview")}
                          title="Inspect AI audit, website code & email thread"
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0B0F] px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-white/20 hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Inspect</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteSingle(lead)}
                          title="Remove lead"
                          className="rounded-lg p-1.5 text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* CARD VIEW */}
      {!isLoading && pagedLeads.length > 0 && viewMode === "cards" && (
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
          {pagedLeads.map((lead) => {
            const offer = OFFER_PROFILES[normalizeOfferTrack(lead.offerType)];
            const country = resolveLeadCountry(lead.targetCountry, lead.city);
            const lt = getLeadLocalTimeInfo(lead.city, lead.targetCountry);

            return (
              <div
                key={lead.id}
                className={`flex flex-col justify-between rounded-2xl border bg-[#0B0B0F] p-4 transition hover:border-white/20 ${
                  selectedIds.has(lead.id)
                    ? "border-[#F97316]/50"
                    : "border-white/[0.08]"
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <input
                        type="checkbox"
                        aria-label={`Select ${lead.businessName}`}
                        checked={selectedIds.has(lead.id)}
                        onChange={() => toggleSelectOne(lead.id)}
                        className="mt-1 h-3.5 w-3.5 shrink-0 rounded accent-[#F97316]"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onInspectLead(lead, "overview")}
                          className="text-left text-sm font-bold text-white hover:text-[#FB923C]"
                        >
                          {lead.businessName}
                        </button>
                        <p className="text-xs text-zinc-500">
                          {lead.category} · {lead.city}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-zinc-300">
                            {offer.shortBadge} · {country.shortLabel}
                          </span>
                          {lead.dealStage === "WON" && (
                            <span className="rounded border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-[#34D399]">
                              Won
                              {lead.dealValue
                                ? ` ${country.currencySymbol}${lead.dealValue.toLocaleString()}`
                                : ""}
                            </span>
                          )}
                          {(lead.leadScore ?? 0) > 0 && (
                            <span
                              title="Gold Lead Quality Score (0–100) based on email quality, MX health, phone, website need & reviews"
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                (lead.leadScore ?? 0) >= 75
                                  ? "border-amber-400/45 bg-amber-500/15 text-amber-300"
                                  : (lead.leadScore ?? 0) >= 55
                                    ? "border-sky-400/30 bg-sky-500/10 text-sky-300"
                                    : "border-white/10 bg-white/[0.04] text-zinc-400"
                              }`}
                            >
                              {(lead.leadScore ?? 0) >= 75 ? "★ " : ""}
                              {lead.leadScore} Score
                            </span>
                          )}
                          {lead.demoQa && (
                            <span
                              title={
                                lead.demoQa.warnings.length > 0
                                  ? `QA Warnings: ${lead.demoQa.warnings.join(" | ")}`
                                  : "Passed Automated Visual & DOM QA"
                              }
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                                lead.demoQa.passed
                                  ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-300"
                                  : "border-rose-400/40 bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              QA {lead.demoQa.score}
                            </span>
                          )}
                        </div>
                        {(lead.phone || lead.facebookUrl || lead.instagramUrl) && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            {(() => {
                              const waUrl = buildWhatsAppPitchUrl({
                                phone: lead.phone,
                                businessName: lead.businessName,
                                contactName: lead.contactName,
                                city: lead.city,
                                demoUrl: lead.demoUrl,
                                targetCountry: lead.targetCountry,
                              });
                              if (!waUrl) return null;
                              return (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={`1-Click WhatsApp pitch to ${lead.phone}`}
                                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                >
                                  <span>WA Pitch</span>
                                </a>
                              );
                            })()}
                            {lead.facebookUrl && (
                              <a
                                href={lead.facebookUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open business Facebook page"
                                className="inline-flex items-center rounded-md border border-blue-500/35 bg-blue-500/12 px-1.5 py-0.5 text-[10px] font-bold text-blue-300 hover:bg-blue-500/25"
                              >
                                FB
                              </a>
                            )}
                            {lead.instagramUrl && (
                              <a
                                href={lead.instagramUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Open business Instagram profile"
                                className="inline-flex items-center rounded-md border border-pink-500/35 bg-pink-500/12 px-1.5 py-0.5 text-[10px] font-bold text-pink-300 hover:bg-pink-500/25"
                              >
                                IG
                              </a>
                            )}
                          </div>
                        )}
                        {(lead.contactName || lead.linkedinUrl) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {lead.linkedinUrl ? (
                              <>
                                <a
                                  href={lead.linkedinUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-[#0A66C2]/40 bg-[#0A66C2]/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-[#0A66C2]/30"
                                >
                                  <span className="font-bold">in</span>
                                  <span className="max-w-[145px] truncate">
                                    {lead.contactName || "LinkedIn"}
                                    {lead.contactTitle ? ` · ${lead.contactTitle}` : ""}
                                  </span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyLinkedInDm(lead)}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 hover:text-white"
                                >
                                  {copiedDmLeadId === lead.id ? (
                                    <Check className="h-2.5 w-2.5 text-[#34D399]" />
                                  ) : (
                                    <Copy className="h-2.5 w-2.5" />
                                  )}
                                  <span>{copiedDmLeadId === lead.id ? "Copied" : "DM"}</span>
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-zinc-400">{lead.contactName}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    {lead.rating > 0 && (
                      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-white/[0.04] px-2 py-1">
                        <Star className="h-3 w-3 fill-[#F97316] text-[#F97316]" />
                        <span className="font-mono text-xs font-bold text-white">
                          {lead.rating.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-zinc-500">({lead.reviewCount})</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <WebsiteStatusBadge status={lead.websiteStatus} />
                    <EmailStatusBadge
                      status={lead.emailStatus}
                      paused={Boolean(lead.sequencePaused)}
                    />
                    {lead.sequenceStep > 0 && (
                      <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                        Step {lead.sequenceStep}/4
                      </span>
                    )}
                    {lead.draftReplyBody && (
                      <button
                        type="button"
                        onClick={() => onInspectLead(lead, "thread")}
                        className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        <span>AI Draft Ready</span>
                      </button>
                    )}
                    {(lead.openCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                        <Eye className="h-2.5 w-2.5" />
                        <span>Opened {lead.openCount}x</span>
                      </span>
                    )}
                    {(lead.clickCount ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#F97316]/45 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#FB923C]">
                        <MousePointerClick className="h-2.5 w-2.5" />
                        <span>Visited {lead.clickCount}x</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-white/[0.05] bg-[#14141B] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500">Email</span>
                      <div className="flex min-w-0 items-center gap-1.5">
                        {lead.extractedEmail &&
                          classifyEmailInboxType(lead.extractedEmail, lead.contactName) ===
                            "owner_direct" && (
                            <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-[#34D399]">
                              Direct
                            </span>
                          )}
                        <span className="truncate font-mono text-zinc-200">
                          {lead.extractedEmail ?? "Not found"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500">Local Time</span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          lt.isPrimeBusinessHours ? "text-emerald-300" : "text-zinc-400"
                        }`}
                      >
                        {lt.dayShort} {lt.formattedTime} · {lt.statusLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500">Live Demo URL</span>
                      {lead.demoUrl ? (
                        <a
                          href={withPreviewParam(lead.demoUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#34D399] hover:underline"
                        >
                          <span>Open Site</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-zinc-600">Not published</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                  {renderNextActionButton(lead)}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onInspectLead(lead, "overview")}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Inspect</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmDeleteSingle(lead)}
                      title="Remove lead"
                      className="rounded-lg p-1.5 text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Bar (Table & Cards) */}
      {!isLoading && viewMode !== "pipeline" && sortedLeads.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-3 text-xs text-zinc-400">
          <span>
            Showing{" "}
            <strong className="text-zinc-200">{(safePage - 1) * PAGE_SIZE + 1}</strong>–
            <strong className="text-zinc-200">
              {Math.min(safePage * PAGE_SIZE, sortedLeads.length)}
            </strong>{" "}
            of <strong className="text-zinc-200">{sortedLeads.length}</strong> leads
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 py-1 font-semibold text-zinc-300 hover:text-white disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-mono text-[11px] text-zinc-300">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 py-1 font-semibold text-zinc-300 hover:text-white disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* PIPELINE KANBAN CRM VIEW */}
      {!isLoading && sortedLeads.length > 0 && viewMode === "pipeline" && (
        <DealPipelineBoard
          leads={sortedLeads}
          busyLeadIds={busyLeadIds}
          onInspectLead={onInspectLead}
          onUpdateLeadCrm={onUpdateLeadCrm}
        />
      )}
    </section>
  );
}
