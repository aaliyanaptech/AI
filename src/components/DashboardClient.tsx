"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Users,
  Globe,
  Mail,
  MessageSquare,
  CalendarCheck2,
  CheckCircle2,
  AlertCircle,
  X,
  Terminal,
  ArrowRight,
  KeyRound,
  Eye,
} from "lucide-react";
import type {
  ActivityLogItem,
  IntegrationStatusSummary,
  LeadDTO,
  RealtimeEventPayload,
} from "@/lib/types";
import { Navbar } from "./Navbar";
import { PipelineStepper } from "./PipelineStepper";
import { LeadFinderPanel } from "./LeadFinderPanel";
import { LeadTableAndCards } from "./LeadTableAndCards";
import { LeadInspectorDrawer } from "./LeadInspectorDrawer";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  detail?: string;
}

export function DashboardClient() {
  const [leads, setLeads] = useState<LeadDTO[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatusSummary | null>(null);
  const [agencyName, setAgencyName] = useState("LeadForge Digital");
  const [calendarBookingLink, setCalendarBookingLink] = useState("");
  const [dueFollowUps, setDueFollowUps] = useState(0);

  const [isLoading, setIsLoading] = useState(true);
  const [isScraping, setIsScraping] = useState(false);
  const [isRunningCron, setIsRunningCron] = useState(false);
  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const [autoProgress, setAutoProgress] = useState<{
    done: number;
    total: number;
    currentName: string;
  } | null>(null);
  const stopAutoRef = useRef(false);
  const autoCronTriggeredRef = useRef(false);
  const [activeRunningStage, setActiveRunningStage] = useState<number | null>(null);
  const [selectedStageFilter, setSelectedStageFilter] = useState<number | null>(null);
  const [busyLeadIds, setBusyLeadIds] = useState<Record<string, string>>({});

  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

  const [inspectedLeadId, setInspectedLeadId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"overview" | "website" | "thread">("overview");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (type: ToastMessage["type"], title: string, detail?: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const upsertLeadInState = useCallback((updated: LeadDTO) => {
    setLeads((prev) => {
      const existing = prev.find((l) => l.id === updated.id);
      if (existing) {
        const merged: LeadDTO = {
          ...updated,
          contactName: updated.contactName ?? existing.contactName ?? null,
          contactTitle: updated.contactTitle ?? existing.contactTitle ?? null,
          linkedinUrl: updated.linkedinUrl ?? existing.linkedinUrl ?? null,
          openCount: updated.openCount ?? existing.openCount ?? 0,
          lastOpenedAt: updated.lastOpenedAt ?? existing.lastOpenedAt ?? null,
          clickCount: updated.clickCount ?? existing.clickCount ?? 0,
          lastClickedAt: updated.lastClickedAt ?? existing.lastClickedAt ?? null,
        };
        return prev.map((l) => (l.id === updated.id ? merged : l));
      }
      return [updated, ...prev];
    });
  }, []);

  const fetchLeads = useCallback(async (silent = false) => {
    try {
      const res = await fetch("/api/leads", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load pipeline leads");
      const data = (await res.json()) as {
        leads: LeadDTO[];
        integrations: IntegrationStatusSummary;
        agencyName: string;
        calendarBookingLink: string;
        dueFollowUps: number;
      };
      setLeads(data.leads);
      setIntegrations(data.integrations);
      setAgencyName(data.agencyName);
      setCalendarBookingLink(data.calendarBookingLink);
      setDueFollowUps(data.dueFollowUps);
    } catch (err) {
      if (!silent) {
        pushToast(
          "error",
          "Could not load pipeline",
          err instanceof Error ? err.message : "Database error"
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [pushToast]);

  // Initial fetch
  useEffect(() => {
    void fetchLeads();
  }, [fetchLeads]);

  // Serverless-safe live sync (keeps Open Pixel, Demo Clicks & Replies fresh on Vercel)
  useEffect(() => {
    const syncIfIdle = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        !isScraping &&
        !isAutoRunning &&
        !isRunningCron
      ) {
        void fetchLeads(true);
      }
    };

    const interval = setInterval(syncIfIdle, 15000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncIfIdle();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchLeads, isScraping, isAutoRunning, isRunningCron]);

  // Real-time Server-Sent Events (SSE) subscription
  useEffect(() => {
    const source = new EventSource("/api/events");

    source.onopen = () => {
      setRealtimeConnected(true);
    };

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as RealtimeEventPayload;
        switch (payload.type) {
          case "connected":
            setRealtimeConnected(true);
            if (payload.recentLogs.length > 0) {
              setActivityLogs(payload.recentLogs);
            }
            break;
          case "activity":
            setActivityLogs((prev) => [payload.log, ...prev].slice(0, 30));
            break;
          case "stage":
            setActiveRunningStage(payload.stage);
            break;
          case "lead:created":
            upsertLeadInState(payload.lead);
            break;
          case "lead:updated":
            upsertLeadInState(payload.lead);
            break;
          case "lead:deleted":
            setLeads((prev) => prev.filter((l) => l.id !== payload.leadId));
            break;
          case "leads:cleared":
            setLeads([]);
            break;
          case "settings:updated":
            setIntegrations(payload.integrations);
            break;
        }
      } catch {
        // Ignore malformed SSE chunks
      }
    };

    source.onerror = () => {
      setRealtimeConnected(false);
    };

    return () => {
      source.close();
      setRealtimeConnected(false);
    };
  }, [upsertLeadInState]);

  // Recompute dueFollowUps live when leads update
  useEffect(() => {
    const now = Date.now();
    setDueFollowUps(
      leads.filter(
        (l) =>
          l.emailStatus === "EMAILED" &&
          !l.replied &&
          l.followUpDueAt !== null &&
          new Date(l.followUpDueAt).getTime() <= now
      ).length
    );
  }, [leads]);

  const setLeadBusy = (leadId: string, label: string | null) => {
    setBusyLeadIds((prev) => {
      const next = { ...prev };
      if (label === null) delete next[leadId];
      else next[leadId] = label;
      return next;
    });
  };

  const handleBuildLead = async (leadId: string): Promise<LeadDTO | null> => {
    setLeadBusy(leadId, "AI Building...");
    try {
      const res = await fetch("/api/leads/analyze-and-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; modelUsed?: string; error?: string };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Website generation failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `Built AI website for ${data.lead.businessName}`,
        `Generated live via ${data.modelUsed ?? "LLM"}`
      );
      return data.lead;
    } catch (err) {
      pushToast("error", "AI Build Failed", err instanceof Error ? err.message : "Unknown error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleDeployLead = async (leadId: string): Promise<LeadDTO | null> => {
    setLeadBusy(leadId, "Deploying...");
    try {
      const res = await fetch("/api/deploy/vercel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; demoUrl?: string; error?: string };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Vercel deployment failed");
      }
      upsertLeadInState(data.lead);
      pushToast("success", `${data.lead.businessName} Deployed Live!`, data.demoUrl);
      return data.lead;
    } catch (err) {
      pushToast(
        "error",
        "Vercel Deploy Failed",
        err instanceof Error ? err.message : "Unknown error"
      );
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleSendOutreach = async (leadId: string): Promise<LeadDTO | null> => {
    setLeadBusy(leadId, "Sending Email...");
    try {
      const res = await fetch("/api/outreach/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; provider?: string; error?: string };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Outreach failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `Live email sent to ${data.lead.businessName}`,
        `Delivered via ${data.provider} · 24h auto follow-up queued`
      );
      return data.lead;
    } catch (err) {
      pushToast("error", "Outreach Failed", err instanceof Error ? err.message : "Unknown error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const runAutoPipelineForLeads = async (targets: LeadDTO[]) => {
    if (isAutoRunning || targets.length === 0) return;

    stopAutoRef.current = false;
    setIsAutoRunning(true);
    let builtCount = 0;
    let deployedCount = 0;
    let emailedNow = 0;
    let skippedNoEmail = 0;

    pushToast(
      "info",
      `Full Autopilot Started (${targets.length} lead${targets.length === 1 ? "" : "s"})`,
      "Running AI Analysis → Build Website → Go Live → Outreach Email automatically."
    );

    try {
      for (let i = 0; i < targets.length; i++) {
        if (stopAutoRef.current) {
          pushToast("info", "Autopilot Stopped", `Processed ${i} of ${targets.length} leads.`);
          break;
        }

        let current = targets[i];
        setAutoProgress({
          done: i,
          total: targets.length,
          currentName: current.businessName,
        });

        // Stages 3 & 4: AI Analysis + Build Website
        if (!current.generatedHtml) {
          const built = await handleBuildLead(current.id);
          if (!built) {
            await new Promise((r) => setTimeout(r, 800));
            continue;
          }
          current = built;
          builtCount++;
        }

        if (stopAutoRef.current) break;

        // Stage 5: Go Live on Vercel
        if (!current.demoUrl) {
          const live = await handleDeployLead(current.id);
          if (!live) {
            await new Promise((r) => setTimeout(r, 800));
            continue;
          }
          current = live;
          deployedCount++;
        }

        if (stopAutoRef.current) break;

        // Stage 6: Live Outreach Email (only when a real email exists)
        if (current.emailStatus === "NOT_SENT") {
          if (current.extractedEmail) {
            const sent = await handleSendOutreach(current.id);
            if (sent) emailedNow++;
          } else {
            skippedNoEmail++;
          }
        }

        setAutoProgress({
          done: i + 1,
          total: targets.length,
          currentName: current.businessName,
        });

        if (i < targets.length - 1 && !stopAutoRef.current) {
          await new Promise((r) => setTimeout(r, 600));
        }
      }

      if (!stopAutoRef.current) {
        const parts: string[] = [];
        if (builtCount > 0) parts.push(`${builtCount} built`);
        if (deployedCount > 0) parts.push(`${deployedCount} live`);
        if (emailedNow > 0) parts.push(`${emailedNow} emailed`);
        if (skippedNoEmail > 0) parts.push(`${skippedNoEmail} without email`);
        pushToast(
          "success",
          "Full Autopilot Complete!",
          parts.length > 0 ? parts.join(" · ") : "All selected leads are up to date."
        );
      }
    } finally {
      setIsAutoRunning(false);
      setAutoProgress(null);
      stopAutoRef.current = false;
    }
  };

  const handleStopAutopilot = () => {
    stopAutoRef.current = true;
    pushToast("info", "Stopping Autopilot...", "Finishing the current step safely.");
  };

  const handleGenerateLeads = async (params: {
    category: string;
    city: string;
    count: number;
    autoPilot: boolean;
    requireEmail: boolean;
    source: "google_maps" | "linkedin";
    roleFilter: "all" | "founder_owner" | "ceo_president" | "doctor_practice" | "partner_director";
  }) => {
    setIsScraping(true);
    let scrapedLeads: LeadDTO[] = [];
    try {
      const res = await fetch("/api/leads/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: params.category,
          city: params.city,
          count: params.count,
          requireEmail: params.requireEmail,
          source: params.source,
          roleFilter: params.roleFilter,
        }),
      });
      const data = (await res.json()) as {
        leads?: LeadDTO[];
        provider?: string;
        warning?: string | null;
        count?: number;
        duplicatesSkipped?: number;
        noEmailSkipped?: number;
        allDuplicates?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.leads) {
        throw new Error(data.error || "Live scraping failed");
      }

      scrapedLeads = data.leads;
      for (const l of data.leads) {
        upsertLeadInState(l);
      }

      const skipNotes: string[] = [];
      if (data.duplicatesSkipped) skipNotes.push(`${data.duplicatesSkipped} duplicate(s)`);
      if (data.noEmailSkipped) skipNotes.push(`${data.noEmailSkipped} no-email`);

      if (data.allDuplicates) {
        pushToast(
          "info",
          `0 new leads (${skipNotes.join(" & ") || "all"} skipped)`,
          data.message || "Try another city or business category."
        );
      } else {
        pushToast(
          "success",
          `Imported ${data.count} new ${params.category} lead${data.count === 1 ? "" : "s"}`,
          `Live source: ${data.provider}${skipNotes.length > 0 ? ` · skipped ${skipNotes.join(", ")}` : ""}`
        );
      }
      if (data.warning) {
        pushToast("info", "Google Places / SerpApi Notice", data.warning);
      }
    } catch (err) {
      pushToast(
        "error",
        "Live Lead Search Failed",
        err instanceof Error ? err.message : "Unknown error"
      );
    } finally {
      setIsScraping(false);
    }

    if (params.autoPilot && scrapedLeads.length > 0) {
      const actionable = scrapedLeads.filter((l) => Boolean(l.extractedEmail));
      if (actionable.length > 0) {
        await runAutoPipelineForLeads(actionable);
      }
    }
  };

  const handleRunFullAutopilot = async () => {
    const pending = leads.filter(
      (l) =>
        Boolean(l.extractedEmail) &&
        (!l.generatedHtml || !l.demoUrl || l.emailStatus === "NOT_SENT")
    );
    if (pending.length === 0) {
      pushToast(
        "info",
        "All leads with email are processed",
        "Leads without an email are skipped automatically to save AI & Vercel quota."
      );
      return;
    }

    // Priority: (1) live waiting for email, (2) built waiting for deploy, (3) unbuilt with email
    const sorted = [...pending].sort((a, b) => {
      const score = (l: LeadDTO) => {
        if (l.demoUrl && l.emailStatus === "NOT_SENT") return 3;
        if (l.generatedHtml && !l.demoUrl) return 2;
        return 1;
      };
      return score(b) - score(a);
    });

    await runAutoPipelineForLeads(sorted);
  };

  const handleUpdateEmail = async (leadId: string, email: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extractedEmail: email }),
      });
      const data = (await res.json()) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) throw new Error(data.error || "Could not update email");
      upsertLeadInState(data.lead);
      pushToast("success", "Saved verified email", email);
    } catch (err) {
      pushToast("error", "Email Update Failed", err instanceof Error ? err.message : "Error");
    }
  };

  const handleRunFollowUpCron = useCallback(async (silent = false) => {
    setIsRunningCron(true);
    try {
      const res = await fetch("/api/cron/follow-up", { method: "POST" });
      const data = (await res.json()) as { processedCount?: number; error?: string };
      if (!res.ok) throw new Error(data.error || "Cron run failed");
      await fetchLeads();
      if (!silent || (data.processedCount ?? 0) > 0) {
        pushToast(
          "success",
          "24-Hour Follow-Up Sweep Complete",
          data.processedCount
            ? `Sent ${data.processedCount} live follow-up email(s).`
            : "No emailed leads have crossed the 24-hour follow-up threshold yet."
        );
      }
    } catch (err) {
      if (!silent) {
        pushToast("error", "Follow-Up Cron Error", err instanceof Error ? err.message : "Error");
      }
    } finally {
      setIsRunningCron(false);
    }
  }, [fetchLeads, pushToast]);

  // Automatic 24-hour follow-up runner (works in both Desktop App & Web without external cron)
  useEffect(() => {
    if (
      dueFollowUps > 0 &&
      integrations &&
      integrations.emailSender !== "unconfigured" &&
      !isRunningCron &&
      !autoCronTriggeredRef.current
    ) {
      autoCronTriggeredRef.current = true;
      void handleRunFollowUpCron(true);
    }
    if (dueFollowUps === 0) {
      autoCronTriggeredRef.current = false;
    }
  }, [dueFollowUps, integrations, isRunningCron, handleRunFollowUpCron]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (integrations && integrations.emailSender !== "unconfigured") {
        void handleRunFollowUpCron(true);
      }
    }, 15 * 60 * 1000);
    return () => clearInterval(timer);
  }, [integrations, handleRunFollowUpCron]);

  const handleDeleteLead = async (leadId: string) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to remove lead");
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      if (inspectedLeadId === leadId) setInspectedLeadId(null);
    } catch (err) {
      pushToast("error", "Delete Failed", err instanceof Error ? err.message : "Error");
    }
  };

  const inspectedLead = leads.find((l) => l.id === inspectedLeadId) ?? null;

  const missingApis: string[] = [];
  if (integrations) {
    if (integrations.aiModel === "unconfigured") missingApis.push("Gemini or OpenAI API Key");
    if (integrations.deployment === "unconfigured") missingApis.push("Vercel Token");
    if (integrations.emailSender === "unconfigured") missingApis.push("Resend or SMTP");
  }

  const liveDemosCount = leads.filter((l) => Boolean(l.demoUrl)).length;
  const emailedCount = leads.filter((l) => l.emailStatus !== "NOT_SENT").length;
  const openedLeadsCount = leads.filter((l) => (l.openCount ?? 0) > 0).length;
  const clickedLeadsCount = leads.filter((l) => (l.clickCount ?? 0) > 0).length;
  const repliedCount = leads.filter(
    (l) => l.replied || l.emailStatus === "REPLIED" || l.emailStatus === "MEETING_BOOKED"
  ).length;
  const bookedCount = leads.filter((l) => l.emailStatus === "MEETING_BOOKED").length;

  return (
    <div className="obsidian-grid min-h-screen bg-[#0B0B0F]">
      <Navbar
        integrations={integrations}
        agencyName={agencyName}
        realtimeConnected={realtimeConnected}
      />

      <main className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Live API Readiness Banner (only shown if keys are missing) */}
        {missingApis.length > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl border border-[#F97316]/35 bg-[#F97316]/[0.07] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#FB923C]" />
              <div className="text-xs">
                <p className="font-bold text-orange-100">
                  Live Real-Time Mode Active — Configure API Keys for Full Automation
                </p>
                <p className="mt-0.5 text-zinc-300">
                  Live Lead Search works right now via{" "}
                  <span className="font-mono text-[#34D399]">
                    {integrations?.leadScraper ?? "openstreetmap"}
                  </span>
                  . Add <strong className="text-white">{missingApis.join(", ")}</strong> to unlock{" "}
                  {missingApis.length === 1 && integrations?.emailSender === "unconfigured"
                    ? "Stages 6–8 (Cold Outreach Email, AI Replies & 24h Auto Follow-Up)."
                    : "all remaining automated pipeline stages."}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
              {integrations?.emailSender === "unconfigured" && (
                <Link
                  href="/mail"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#14141B] px-3.5 py-2 text-xs font-bold text-white transition hover:border-[#F97316]"
                >
                  <Mail className="h-3.5 w-3.5 text-[#F97316]" />
                  <span>Attach Mailbox</span>
                </Link>
              )}
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 py-2 text-xs font-bold text-white shadow-amber-glow transition hover:bg-orange-500"
              >
                <span>Configure Keys</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* 8-Stage Pipeline Stepper */}
        <PipelineStepper
          leads={leads}
          activeRunningStage={activeRunningStage}
          selectedStageFilter={selectedStageFilter}
          onSelectStage={setSelectedStageFilter}
        />

        {/* Lead Finder Control Panel */}
        <LeadFinderPanel isScraping={isScraping} onGenerateLeads={handleGenerateLeads} />

        {/* Agency Telemetry KPI Strip */}
        <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: "Live Leads",
              value: leads.length,
              sub: `${leads.filter((l) => l.websiteStatus === "NO_WEBSITE").length} no website`,
              icon: Users,
              accent: "text-zinc-200",
            },
            {
              label: "Live on Vercel",
              value: liveDemosCount,
              sub: `${leads.filter((l) => Boolean(l.generatedHtml)).length} AI sites built`,
              icon: Globe,
              accent: "text-[#FB923C]",
            },
            {
              label: "Outreach Sent",
              value: emailedCount,
              sub: `${dueFollowUps} due for 24h bump`,
              icon: Mail,
              accent: "text-blue-400",
            },
            {
              label: "Emails Opened",
              value: openedLeadsCount,
              sub: `${emailedCount > 0 ? Math.round((openedLeadsCount / emailedCount) * 100) : 0}% open · ${clickedLeadsCount} clicked`,
              icon: Eye,
              accent: "text-cyan-400",
            },
            {
              label: "Client Replies",
              value: repliedCount,
              sub:
                emailedCount > 0
                  ? `${Math.round((repliedCount / emailedCount) * 100)}% reply rate`
                  : "0% reply rate",
              icon: MessageSquare,
              accent: "text-violet-400",
            },
            {
              label: "Meetings Booked",
              value: bookedCount,
              sub: "Autonomous closes",
              icon: CalendarCheck2,
              accent: "text-[#34D399]",
            },
          ].map((kpi) => {
            const Icon = kpi.icon;
            return (
              <div
                key={kpi.label}
                className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4 shadow-card-subtle"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    {kpi.label}
                  </span>
                  <Icon className={`h-4 w-4 ${kpi.accent}`} />
                </div>
                <p className="mt-2 font-mono text-2xl font-extrabold text-white">{kpi.value}</p>
                <p className="mt-0.5 text-[11px] text-zinc-500">{kpi.sub}</p>
              </div>
            );
          })}
        </section>

        {/* Live Real-Time Activity Stream */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-4 shadow-card-subtle">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#F97316]" />
              <h3 className="text-xs font-bold uppercase tracking-[0.15em] text-zinc-300">
                Real-Time Pipeline Event Stream
              </h3>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  realtimeConnected
                    ? "bg-[#10B981]/15 text-[#34D399]"
                    : "bg-sky-500/15 text-sky-300"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    realtimeConnected ? "bg-[#10B981]" : "bg-sky-400 animate-pulse"
                  }`}
                />
                {realtimeConnected ? "LIVE STREAM" : "LIVE SYNC"}
              </span>
            </div>
            {activityLogs.length > 0 && (
              <button
                type="button"
                onClick={() => setActivityLogs([])}
                className="text-[11px] text-zinc-500 hover:text-zinc-300"
              >
                Clear log
              </button>
            )}
          </div>

          {activityLogs.length === 0 ? (
            <p className="rounded-xl border border-white/[0.05] bg-[#0B0B0F] px-3.5 py-2.5 font-mono text-[11px] text-zinc-500">
              Listening for live events — run a lead search, AI build, Vercel deployment, or receive
              an inbound email reply webhook to watch live telemetry stream here.
            </p>
          ) : (
            <div className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-white/[0.05] bg-[#0B0B0F] p-3 font-mono text-[11px]">
              {activityLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2.5">
                  <span className="shrink-0 text-zinc-600">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                  {log.stage !== null && (
                    <span className="shrink-0 rounded bg-white/[0.06] px-1.5 text-[10px] text-zinc-400">
                      S{log.stage}
                    </span>
                  )}
                  <span
                    className={
                      log.level === "error"
                        ? "text-red-400"
                        : log.level === "success"
                          ? "text-[#34D399]"
                          : log.level === "warning"
                            ? "text-amber-300"
                            : "text-zinc-300"
                    }
                  >
                    {log.message}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Leads Table / Cards */}
        <LeadTableAndCards
          leads={leads}
          isLoading={isLoading}
          isScraping={isScraping}
          busyLeadIds={busyLeadIds}
          dueFollowUps={dueFollowUps}
          isRunningCron={isRunningCron}
          isAutoRunning={isAutoRunning}
          autoProgress={autoProgress}
          selectedStageFilter={selectedStageFilter}
          onInspectLead={(lead, tab = "overview") => {
            setInspectedLeadId(lead.id);
            setInspectorTab(tab);
          }}
          onBuildLead={async (id) => {
            await handleBuildLead(id);
          }}
          onDeployLead={async (id) => {
            await handleDeployLead(id);
          }}
          onSendOutreach={async (id) => {
            await handleSendOutreach(id);
          }}
          onDeleteLead={handleDeleteLead}
          onRunFollowUpCron={() => handleRunFollowUpCron(false)}
          onRunFullAutopilot={handleRunFullAutopilot}
          onStopAutopilot={handleStopAutopilot}
        />
      </main>

      {/* Slide-Over Lead Inspector Drawer */}
      <LeadInspectorDrawer
        lead={inspectedLead}
        initialTab={inspectorTab}
        calendarBookingLink={calendarBookingLink}
        busyLabel={inspectedLead ? busyLeadIds[inspectedLead.id] : undefined}
        onClose={() => setInspectedLeadId(null)}
        onBuildLead={async (id) => {
          await handleBuildLead(id);
        }}
        onDeployLead={async (id) => {
          await handleDeployLead(id);
        }}
        onSendOutreach={async (id) => {
          await handleSendOutreach(id);
        }}
        onUpdateEmail={handleUpdateEmail}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-2xl backdrop-blur-xl ${
              toast.type === "error"
                ? "border-red-500/35 bg-[#191114]/95 text-red-100"
                : toast.type === "info"
                  ? "border-[#F97316]/35 bg-[#181410]/95 text-orange-100"
                  : "border-[#10B981]/35 bg-[#101916]/95 text-emerald-100"
            }`}
          >
            {toast.type === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold">{toast.title}</p>
              {toast.detail && <p className="mt-0.5 text-[11px] opacity-80">{toast.detail}</p>}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-zinc-400 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
