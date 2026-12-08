"use client";

import { useState } from "react";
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
} from "lucide-react";
import {
  buildShortLinkedInDm,
  classifyEmailInboxType,
  normalizeOfferTrack,
  OFFER_PROFILES,
  resolveLeadCountry,
} from "@/lib/offer-country";
import { getLeadLocalTimeInfo } from "@/lib/timezone";
import type { DealStageOverride, EmailStatus, LeadDTO } from "@/lib/types";
import { CampaignAnalyticsPanel, exportLeadsToCsv } from "./CampaignAnalyticsPanel";
import { DealPipelineBoard } from "./DealPipelineBoard";

interface LeadTableAndCardsProps {
  leads: LeadDTO[];
  isLoading: boolean;
  isScraping: boolean;
  busyLeadIds: Record<string, string>;
  dueFollowUps: number;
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
  onRunFollowUpCron: () => Promise<void>;
  onSyncReplies: () => Promise<void>;
  onFollowUpHotOpeners: () => Promise<void>;
  onRunFullAutopilot: () => Promise<void>;
  onStopAutopilot: () => void;
  onOpenCsvImport?: () => void;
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
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F97316]/35 bg-[#F97316]/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#FB923C]">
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

export function EmailStatusBadge({ status }: { status: EmailStatus }) {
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
    case "FOLLOW_UP_SENT":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
          <Clock className="h-3 w-3" />
          Follow-up Sent
        </span>
      );
    case "EMAILED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300">
          <Mail className="h-3 w-3" />
          Sent
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-zinc-400">
          Not Sent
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

export function LeadTableAndCards({
  leads,
  isLoading,
  isScraping,
  busyLeadIds,
  dueFollowUps,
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
  onRunFollowUpCron,
  onSyncReplies,
  onFollowUpHotOpeners,
  onRunFullAutopilot,
  onStopAutopilot,
  onOpenCsvImport,
  onUpdateLeadCrm,
}: LeadTableAndCardsProps) {
  const [viewMode, setViewMode] = useState<"table" | "cards" | "pipeline">("table");
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [copiedDmLeadId, setCopiedDmLeadId] = useState<string | null>(null);
  const [copiedDmLen, setCopiedDmLen] = useState<number>(0);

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

  const filteredLeads = leads.filter((lead) => {
    if (selectedStageFilter !== null) {
      if (selectedStageFilter === 3 && !lead.aiAudit) return false;
      else if (selectedStageFilter === 4 && !lead.generatedHtml) return false;
      else if (selectedStageFilter === 5 && !lead.demoUrl) return false;
      else if (selectedStageFilter === 6 && lead.emailStatus === "NOT_SENT") return false;
      else if (
        selectedStageFilter === 7 &&
        !lead.replied &&
        lead.emailStatus !== "REPLIED" &&
        lead.emailStatus !== "MEETING_BOOKED"
      )
        return false;
      else if (
        selectedStageFilter === 8 &&
        lead.emailStatus !== "FOLLOW_UP_SENT" &&
        lead.emailStatus !== "MEETING_BOOKED"
      )
        return false;
    }

    if (statusFilter === "NO_WEBSITE" && lead.websiteStatus !== "NO_WEBSITE") return false;
    if (statusFilter === "NEEDS_REDESIGN" && lead.websiteStatus !== "NEEDS_REDESIGN") return false;
    if (statusFilter === "DEMO_LIVE" && !lead.demoUrl) return false;
    if (statusFilter === "OPENED" && (lead.openCount ?? 0) === 0) return false;
    if (
      statusFilter === "HOT_OPENERS" &&
      !(
        (lead.openCount ?? 0) > 0 &&
        !lead.replied &&
        lead.emailStatus !== "REPLIED" &&
        lead.emailStatus !== "MEETING_BOOKED" &&
        lead.sequenceStep >= 1 &&
        lead.sequenceStep < 4
      )
    )
      return false;
    if (statusFilter === "CLICKED" && (lead.clickCount ?? 0) === 0) return false;
    if (statusFilter === "EMAILED" && lead.emailStatus !== "EMAILED") return false;
    if (statusFilter === "REPLIED" && lead.emailStatus !== "REPLIED") return false;
    if (statusFilter === "MEETING_BOOKED" && lead.emailStatus !== "MEETING_BOOKED") return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay =
        `${lead.businessName} ${lead.category} ${lead.city} ${lead.extractedEmail ?? ""} ${lead.contactName ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }

    return true;
  });

  const pendingAutoCount = leads.filter(
    (l) =>
      Boolean(l.extractedEmail) &&
      (!l.generatedHtml || !l.demoUrl || l.emailStatus === "NOT_SENT")
  ).length;

  const hotOpenersCount = leads.filter(
    (l) =>
      (l.openCount ?? 0) > 0 &&
      !l.replied &&
      l.emailStatus !== "REPLIED" &&
      l.emailStatus !== "MEETING_BOOKED" &&
      l.sequenceStep >= 1 &&
      l.sequenceStep < 4 &&
      Boolean(l.extractedEmail) &&
      Boolean(l.demoUrl)
  ).length;

  const renderNextActionButton = (lead: LeadDTO) => {
    const busyLabel = busyLeadIds[lead.id];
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

    if (!lead.generatedHtml) {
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
          <span>Publish Live</span>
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
      lead.emailStatus !== "REPLIED" &&
      lead.emailStatus !== "MEETING_BOOKED" &&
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
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/12 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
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
              Real businesses stream in live via SSE as discovery, AI audits, Vercel deployments,
              and inbound replies occur.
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
              pendingAutoCount > 0 && (
                <button
                  type="button"
                  onClick={onRunFullAutopilot}
                  disabled={isScraping}
                  title="Automatically run AI Analysis, Build Website, Go Live on Vercel, and Send Outreach Email for all pending leads"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#F97316] to-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-amber-glow transition hover:brightness-110 disabled:opacity-50"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Run Full Autopilot ({pendingAutoCount} pending)</span>
                </button>
              )
            )}

            {hotOpenersCount > 0 && !isAutoRunning && (
              <button
                type="button"
                onClick={onFollowUpHotOpeners}
                disabled={isScraping || isRunningCron}
                title="Send threaded Re: follow-ups to prospects who opened your email but haven't replied yet"
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
              >
                <Flame className="h-3.5 w-3.5 text-[#FB923C]" />
                <span>Follow Up Hot Openers ({hotOpenersCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSyncReplies}
              disabled={isSyncingReplies}
              title="Scan Hostinger/IMAP Inbox for live client replies and generate AI reply drafts"
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/12 px-3 py-2 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/22 disabled:opacity-50"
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
                  ? "border-[#F97316]/50 bg-[#F97316]/18 text-[#FB923C]"
                  : "border-white/10 bg-white/[0.04] text-zinc-200 hover:border-white/25"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Analytics</span>
            </button>

            {onOpenCsvImport && (
              <button
                type="button"
                onClick={onOpenCsvImport}
                title="Import leads from Apollo, LinkedIn Sales Navigator, or Excel CSV"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/22"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import CSV</span>
              </button>
            )}

            {leads.length > 0 && (
              <button
                type="button"
                onClick={() => exportLeadsToCsv(filteredLeads)}
                title="Export visible leads to CSV / Excel"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/25"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export CSV</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter & Search Row */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "ALL", label: `All (${leads.length})` },
              {
                id: "NO_WEBSITE",
                label: `No Website (${leads.filter((l) => l.websiteStatus === "NO_WEBSITE").length})`,
              },
              {
                id: "NEEDS_REDESIGN",
                label: `Needs Redesign (${leads.filter((l) => l.websiteStatus === "NEEDS_REDESIGN").length})`,
              },
              {
                id: "DEMO_LIVE",
                label: `Live on Vercel (${leads.filter((l) => Boolean(l.demoUrl)).length})`,
              },
              {
                id: "HOT_OPENERS",
                label: `Hot Openers (${hotOpenersCount})`,
              },
              {
                id: "OPENED",
                label: `Opened (${leads.filter((l) => (l.openCount ?? 0) > 0).length})`,
              },
              {
                id: "CLICKED",
                label: `Clicked (${leads.filter((l) => (l.clickCount ?? 0) > 0).length})`,
              },
              {
                id: "REPLIED",
                label: `Replied (${leads.filter((l) => l.emailStatus === "REPLIED").length})`,
              },
              {
                id: "MEETING_BOOKED",
                label: `Booked (${leads.filter((l) => l.emailStatus === "MEETING_BOOKED").length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === tab.id
                    ? "bg-[#F97316]/18 text-[#FB923C] ring-1 ring-[#F97316]/40"
                    : "bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search business, city, email..."
                className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#0B0B0F] pl-8 pr-3 text-xs text-white placeholder-zinc-500 focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                title="Table view"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                  viewMode === "table"
                    ? "bg-white/[0.1] text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-label="Card view"
                title="Card view"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                  viewMode === "cards"
                    ? "bg-white/[0.1] text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("pipeline")}
                aria-label="Pipeline Kanban CRM view"
                title="Visual Deal Pipeline Kanban CRM"
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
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

      {/* Loading / Live Scraping Skeleton */}
      {showAnalytics && leads.length > 0 && (
        <CampaignAnalyticsPanel
          leads={leads}
          onSelectQuery={(q) => setSearchQuery(q)}
        />
      )}

      {(isLoading || (isScraping && filteredLeads.length === 0)) && <SkeletonRows />}

      {/* Empty State — 100% Real-Time, Zero Fake Data */}
      {!isLoading && !isScraping && filteredLeads.length === 0 && (
        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F97316]/30 bg-[#F97316]/10 text-[#F97316]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="text-base font-bold text-white">
            {leads.length === 0 ? "No Live Leads Yet" : "No Matching Leads"}
          </h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-zinc-400">
            {leads.length === 0
              ? 'Enter a Business Category and City in the Lead Finder Control Panel above and click "GENERATE LEADS" to fetch real local businesses in real time.'
              : "Try clearing your search query or status filter to view all live leads."}
          </p>
        </div>
      )}

      {/* TABLE VIEW */}
      {!isLoading && filteredLeads.length > 0 && viewMode === "table" && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] text-left">
            <thead>
              <tr className="border-b border-white/[0.06] bg-[#101016] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="px-5 py-3">Business &amp; Location</th>
                <th className="px-4 py-3">Rating &amp; Reviews</th>
                <th className="px-4 py-3">Extracted Email</th>
                <th className="px-4 py-3">Website Status</th>
                <th className="px-4 py-3">Generated Live Demo</th>
                <th className="px-4 py-3">Email Status</th>
                <th className="px-5 py-3 text-right">Pipeline Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filteredLeads.map((lead) => (
                <tr key={lead.id} className="group transition hover:bg-white/[0.02]">
                  {/* Business */}
                  <td className="px-5 py-4">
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
                        {(() => {
                          const offer = OFFER_PROFILES[normalizeOfferTrack(lead.offerType)];
                          const country = resolveLeadCountry(lead.targetCountry, lead.city);
                          const localTime = getLeadLocalTimeInfo(lead.city, lead.targetCountry);
                          return (
                            <>
                              <span
                                className={`rounded border px-1.5 py-0.2 font-mono text-[9px] font-bold uppercase ${
                                  offer.id === "erp_system"
                                    ? "border-amber-400/35 bg-amber-500/12 text-amber-300"
                                    : offer.id === "ai_automation"
                                      ? "border-violet-400/35 bg-violet-500/12 text-violet-300"
                                      : offer.id === "client_portal"
                                        ? "border-sky-400/35 bg-sky-500/12 text-sky-300"
                                        : "border-white/10 bg-white/[0.04] text-zinc-400"
                                }`}
                              >
                                {offer.shortBadge} · {country.shortLabel}
                              </span>
                              <span
                                title={`Client local time: ${localTime.dayShort} ${localTime.formattedTime} (${localTime.timeZone})`}
                                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.2 font-mono text-[9px] font-semibold ${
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
                                <span className="rounded border border-[#10B981]/40 bg-[#10B981]/15 px-1.5 py-0.2 font-mono text-[9px] font-bold uppercase text-[#34D399]">
                                  Won{lead.dealValue ? ` $${lead.dealValue.toLocaleString()}` : ""}
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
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
                                    <span className="text-[#34D399]">Copied ({copiedDmLen}/200)</span>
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
                  <td className="px-4 py-4">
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
                  <td className="px-4 py-4">
                    {lead.extractedEmail ? (
                      <div className="flex flex-col items-start gap-1">
                        <span className="max-w-[200px] truncate font-mono text-xs text-zinc-200">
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
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-1.5 py-0.5 text-[9px] font-bold text-[#34D399]"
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
                  <td className="px-4 py-4">
                    <WebsiteStatusBadge status={lead.websiteStatus} />
                  </td>

                  {/* Generated Live Demo URL */}
                  <td className="px-4 py-4">
                    {lead.demoUrl ? (
                      <div className="flex flex-col items-start gap-1">
                        <a
                          href={lead.demoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 text-xs font-semibold text-[#34D399] transition hover:bg-[#10B981]/20"
                        >
                          <span>Open Live Site</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <span className="max-w-[180px] truncate font-mono text-[10px] text-zinc-500">
                          {lead.demoUrl.replace(/^https?:\/\//, "")}
                        </span>
                      </div>
                    ) : lead.generatedHtml ? (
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
                  <td className="px-4 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <div className="flex flex-wrap items-center gap-1">
                        <EmailStatusBadge status={lead.emailStatus} />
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
                          className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/18 px-2 py-0.5 text-[10px] font-bold text-violet-200 hover:bg-violet-500/30"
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
                          className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2 py-0.5 text-[10px] font-semibold text-cyan-300"
                        >
                          <Eye className="h-2.5 w-2.5" />
                          <span>Opened {lead.openCount}x</span>
                        </span>
                      )}
                      {(lead.clickCount ?? 0) > 0 && (
                        <span
                          title={
                            lead.lastClickedAt
                              ? `Demo clicked ${lead.clickCount}x · Last clicked ${new Date(lead.lastClickedAt).toLocaleString()}`
                              : `Demo clicked ${lead.clickCount}x`
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-[#F97316]/45 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#FB923C]"
                        >
                          <MousePointerClick className="h-2.5 w-2.5" />
                          <span>Demo Clicked {lead.clickCount}x</span>
                        </span>
                      )}
                      {!lead.replied &&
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
                  <td className="px-5 py-4">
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
                        onClick={() => onDeleteLead(lead.id)}
                        title="Remove lead"
                        className="rounded-lg p-1.5 text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* CARD VIEW */}
      {!isLoading && filteredLeads.length > 0 && viewMode === "cards" && (
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredLeads.map((lead) => (
            <div
              key={lead.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0B0B0F] p-4 transition hover:border-white/[0.16]"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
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
                    {(lead.contactName || lead.linkedinUrl) && (
                      <div className="mt-1">
                        {lead.linkedinUrl ? (
                          <a
                            href={lead.linkedinUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-[#0A66C2]/40 bg-[#0A66C2]/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-[#0A66C2]/30"
                          >
                            <span className="font-bold">in</span>
                            <span className="max-w-[180px] truncate">
                              {lead.contactName || "LinkedIn"}
                              {lead.contactTitle ? ` · ${lead.contactTitle}` : ""}
                            </span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-zinc-400">{lead.contactName}</span>
                        )}
                      </div>
                    )}
                  </div>
                  {lead.rating > 0 && (
                    <div className="flex items-center gap-1 rounded-lg bg-white/[0.04] px-2 py-1">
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
                  <EmailStatusBadge status={lead.emailStatus} />
                  {lead.sequenceStep > 0 && (
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                      Step {lead.sequenceStep}/4
                    </span>
                  )}
                  {lead.draftReplyBody && (
                    <button
                      type="button"
                      onClick={() => onInspectLead(lead, "thread")}
                      className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-500/18 px-2 py-0.5 text-[10px] font-bold text-violet-200"
                    >
                      <Sparkles className="h-2.5 w-2.5" />
                      <span>AI Draft Ready</span>
                    </button>
                  )}
                  {(lead.openCount ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/12 px-2 py-0.5 text-[10px] font-semibold text-cyan-300">
                      <Eye className="h-2.5 w-2.5" />
                      <span>Opened {lead.openCount}x</span>
                    </span>
                  )}
                  {(lead.clickCount ?? 0) > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#F97316]/45 bg-[#F97316]/15 px-2 py-0.5 text-[10px] font-bold text-[#FB923C]">
                      <MousePointerClick className="h-2.5 w-2.5" />
                      <span>Clicked {lead.clickCount}x</span>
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
                          <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.2 text-[9px] font-bold text-[#34D399]">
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
                    {(() => {
                      const lt = getLeadLocalTimeInfo(lead.city, lead.targetCountry);
                      return (
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            lt.isPrimeBusinessHours ? "text-emerald-300" : "text-zinc-400"
                          }`}
                        >
                          {lt.dayShort} {lt.formattedTime} · {lt.statusLabel}
                        </span>
                      );
                    })()}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500">Live Vercel URL</span>
                    {lead.demoUrl ? (
                      <a
                        href={lead.demoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#34D399] hover:underline"
                      >
                        <span>Open Site</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-zinc-600">Not deployed</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                {renderNextActionButton(lead)}
                <button
                  type="button"
                  onClick={() => onInspectLead(lead, "overview")}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Inspect</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PIPELINE KANBAN CRM VIEW */}
      {!isLoading && filteredLeads.length > 0 && viewMode === "pipeline" && (
        <DealPipelineBoard
          leads={filteredLeads}
          busyLeadIds={busyLeadIds}
          onInspectLead={onInspectLead}
          onUpdateLeadCrm={onUpdateLeadCrm}
        />
      )}
    </section>
  );
}
