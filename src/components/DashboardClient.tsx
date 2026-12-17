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
import {
  normalizeOfferTrack,
  resolveLeadCountry,
  type OfferTrack,
  type TargetCountryCode,
} from "@/lib/offer-country";
import { readApiJson } from "@/lib/safe-fetch";
import type {
  ActivityLogItem,
  DealStageOverride,
  IntegrationStatusSummary,
  LeadDTO,
  RealtimeEventPayload,
} from "@/lib/types";
import { Navbar } from "./Navbar";
import { PipelineStepper } from "./PipelineStepper";
import { LeadFinderPanel } from "./LeadFinderPanel";
import { LeadTableAndCards } from "./LeadTableAndCards";
import { LeadInspectorDrawer, type LeadDetailUpdates } from "./LeadInspectorDrawer";
import { CsvImportModal } from "./CsvImportModal";
import { EmailPreviewModal } from "./EmailPreviewModal";
import { AddLeadModal } from "./AddLeadModal";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  detail?: string;
}

function mergeLeadRecord(existing: LeadDTO, updated: LeadDTO): LeadDTO {
  const mergedHtml =
    updated.generatedHtml !== null && updated.generatedHtml !== undefined
      ? updated.generatedHtml
      : updated.hasGeneratedHtml === false
        ? null
        : (existing.generatedHtml ?? null);

  return {
    ...updated,
    generatedHtml: mergedHtml,
    hasGeneratedHtml:
      updated.hasGeneratedHtml !== undefined
        ? updated.hasGeneratedHtml
        : Boolean(mergedHtml || existing.hasGeneratedHtml),
    contactName:
      updated.contactName !== undefined ? updated.contactName : (existing.contactName ?? null),
    contactTitle:
      updated.contactTitle !== undefined ? updated.contactTitle : (existing.contactTitle ?? null),
    linkedinUrl:
      updated.linkedinUrl !== undefined ? updated.linkedinUrl : (existing.linkedinUrl ?? null),
    openCount: updated.openCount ?? existing.openCount ?? 0,
    lastOpenedAt: updated.lastOpenedAt ?? existing.lastOpenedAt ?? null,
    clickCount: updated.clickCount ?? existing.clickCount ?? 0,
    lastClickedAt: updated.lastClickedAt ?? existing.lastClickedAt ?? null,
    websitePainPoints:
      updated.websitePainPoints !== undefined
        ? updated.websitePainPoints
        : (existing.websitePainPoints ?? null),
    sequenceStep: updated.sequenceStep ?? existing.sequenceStep ?? 0,
    sequencePaused:
      updated.sequencePaused !== undefined
        ? updated.sequencePaused
        : (existing.sequencePaused ?? false),
    bouncedAt: updated.bouncedAt !== undefined ? updated.bouncedAt : (existing.bouncedAt ?? null),
    unsubscribedAt:
      updated.unsubscribedAt !== undefined
        ? updated.unsubscribedAt
        : (existing.unsubscribedAt ?? null),
    draftReplySubject:
      updated.draftReplySubject !== undefined
        ? updated.draftReplySubject
        : (existing.draftReplySubject ?? null),
    draftReplyBody:
      updated.draftReplyBody !== undefined
        ? updated.draftReplyBody
        : (existing.draftReplyBody ?? null),
    proposal: updated.proposal !== undefined ? updated.proposal : (existing.proposal ?? null),
    offerType: updated.offerType ?? existing.offerType,
    targetCountry: updated.targetCountry ?? existing.targetCountry,
    dealValue: updated.dealValue ?? existing.dealValue ?? 0,
    dealStage: updated.dealStage ?? existing.dealStage ?? "",
    privateNotes:
      updated.privateNotes !== undefined ? updated.privateNotes : (existing.privateNotes ?? null),
  };
}

export function DashboardClient() {
  const [leads, setLeads] = useState<LeadDTO[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationStatusSummary | null>(null);
  const [agencyName, setAgencyName] = useState("LeadForge Digital");
  const [calendarBookingLink, setCalendarBookingLink] = useState("");
  const [dueFollowUps, setDueFollowUps] = useState(0);
  const [sendDelaySeconds, setSendDelaySeconds] = useState(25);
  const [plainTextColdMode, setPlainTextColdMode] = useState(true);
  const [demoHostingMode, setDemoHostingMode] = useState<"built_in" | "vercel_api">("built_in");
  const [defaultOfferType, setDefaultOfferType] = useState<OfferTrack>("website");
  const [defaultCountry, setDefaultCountry] = useState<TargetCountryCode>("us");

  const [isLoading, setIsLoading] = useState(true);
  const [isScraping, setIsScraping] = useState(false);
  const [isRunningCron, setIsRunningCron] = useState(false);
  const [isSyncingReplies, setIsSyncingReplies] = useState(false);
  const [isAutoRunning, setIsAutoRunning] = useState(false);
  const [autoProgress, setAutoProgress] = useState<{
    done: number;
    total: number;
    currentName: string;
  } | null>(null);
  const stopAutoRef = useRef(false);
  const [activeRunningStage, setActiveRunningStage] = useState<number | null>(null);
  const [selectedStageFilter, setSelectedStageFilter] = useState<number | null>(null);
  const [busyLeadIds, setBusyLeadIds] = useState<Record<string, string>>({});

  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);

  const [inspectedLeadId, setInspectedLeadId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"overview" | "website" | "thread">("overview");
  const [previewOutreachLeadId, setPreviewOutreachLeadId] = useState<string | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const [addLeadModalOpen, setAddLeadModalOpen] = useState(false);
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
        // Trigger browser desktop notification on high-intent buyer events
        if (
          typeof window !== "undefined" &&
          "Notification" in window &&
          Notification.permission === "granted"
        ) {
          const prevClicks = existing.clickCount ?? 0;
          const nextClicks = updated.clickCount ?? 0;
          if (nextClicks > prevClicks) {
            new Notification(`HOT LEAD: ${updated.businessName}`, {
              body: `Visited your live custom demo (${nextClicks}x)!`,
            });
          } else if (
            !existing.replied &&
            updated.replied &&
            updated.emailStatus !== "BOUNCED" &&
            updated.emailStatus !== "UNSUBSCRIBED"
          ) {
            new Notification(`NEW BUYER SIGNAL: ${updated.businessName}`, {
              body:
                updated.emailStatus === "MEETING_BOOKED"
                  ? "Claimed demo / booked a call!"
                  : "Replied to your outreach email!",
            });
          }
        }

        const merged = mergeLeadRecord(existing, updated);
        return prev.map((l) => (l.id === updated.id ? merged : l));
      }
      return [updated, ...prev];
    });
  }, []);

  const upsertManyLeadsInState = useCallback((incoming: LeadDTO[]) => {
    if (incoming.length === 0) return;
    setLeads((prev) => {
      const byId = new Map(prev.map((l) => [l.id, l]));
      const prepended: LeadDTO[] = [];
      for (const item of incoming) {
        const existing = byId.get(item.id);
        if (existing) {
          byId.set(item.id, mergeLeadRecord(existing, item));
        } else {
          byId.set(item.id, item);
          prepended.push(item);
        }
      }
      const updatedExisting = prev.map((l) => byId.get(l.id) ?? l);
      return [...prepended, ...updatedExisting];
    });
  }, []);

  const fetchLeads = useCallback(
    async (silent = false) => {
      try {
        const res = await fetch("/api/leads", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load pipeline leads");
        const data = (await readApiJson(res)) as {
          leads: LeadDTO[];
          integrations: IntegrationStatusSummary;
          agencyName: string;
          calendarBookingLink: string;
          dueFollowUps: number;
          sendDelaySeconds?: number;
          plainTextColdMode?: boolean;
          demoHostingMode?: "built_in" | "vercel_api";
          defaultOfferType?: string;
          defaultCountry?: string;
        };

        // Preserve any already-hydrated generatedHtml in memory across background refreshes
        setLeads((prev) => {
          const prevHtmlById = new Map<string, string>();
          for (const p of prev) {
            if (p.generatedHtml) prevHtmlById.set(p.id, p.generatedHtml);
          }
          return data.leads.map((incoming) => {
            const cachedHtml = prevHtmlById.get(incoming.id);
            if (cachedHtml && incoming.hasGeneratedHtml && !incoming.generatedHtml) {
              return { ...incoming, generatedHtml: cachedHtml };
            }
            return incoming;
          });
        });

        setIntegrations(data.integrations);
        setAgencyName(data.agencyName);
        setCalendarBookingLink(data.calendarBookingLink);
        setDueFollowUps(data.dueFollowUps);
        if (typeof data.sendDelaySeconds === "number") {
          setSendDelaySeconds(data.sendDelaySeconds);
        }
        if (typeof data.plainTextColdMode === "boolean") {
          setPlainTextColdMode(data.plainTextColdMode);
        }
        if (data.demoHostingMode === "built_in" || data.demoHostingMode === "vercel_api") {
          setDemoHostingMode(data.demoHostingMode);
        }
        if (data.defaultOfferType) {
          setDefaultOfferType(normalizeOfferTrack(data.defaultOfferType));
        }
        if (data.defaultCountry) {
          setDefaultCountry(resolveLeadCountry(data.defaultCountry).code);
        }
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
    },
    [pushToast]
  );

  // Initial fetch
  useEffect(() => {
    void fetchLeads();
  }, [fetchLeads]);

  // Lightweight visibility-aware background sync (45s when visible & idle; no duplicate 15s polling spam)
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

    const interval = setInterval(syncIfIdle, 45000);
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

  // Recompute dueFollowUps live when leads update (excluding paused, bounced & opted-out)
  useEffect(() => {
    const now = Date.now();
    setDueFollowUps(
      leads.filter(
        (l) =>
          (l.emailStatus === "EMAILED" || l.emailStatus === "FOLLOW_UP_SENT") &&
          !l.replied &&
          !l.sequencePaused &&
          l.sequenceStep < 4 &&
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

  // Lazy-load full generatedHtml on demand when opening the Inspector Drawer
  const handleHydrateLeadHtml = useCallback(
    async (leadId: string) => {
      try {
        const res = await fetch(`/api/leads/${leadId}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await readApiJson(res)) as { lead?: LeadDTO };
        if (data.lead) {
          upsertLeadInState(data.lead);
        }
      } catch {
        // Silent retry available in UI
      }
    },
    [upsertLeadInState]
  );

  const handleBuildLead = async (leadId: string): Promise<LeadDTO | null> => {
    setLeadBusy(leadId, "AI Building...");
    try {
      const res = await fetch("/api/leads/analyze-and-build", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = (await readApiJson(res)) as { lead?: LeadDTO; modelUsed?: string; error?: string };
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
    setLeadBusy(leadId, "Publishing...");
    try {
      const res = await fetch("/api/deploy/vercel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = (await readApiJson(res)) as {
        lead?: LeadDTO;
        demoUrl?: string;
        fallbackNote?: string;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Live publishing failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `${data.lead.businessName} Published Live!`,
        data.fallbackNote ? `${data.fallbackNote} · ${data.demoUrl}` : data.demoUrl
      );
      return data.lead;
    } catch (err) {
      pushToast(
        "error",
        "Live Publish Failed",
        err instanceof Error ? err.message : "Unknown error"
      );
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleSendOutreach = async (
    leadId: string,
    options?: {
      respectBusinessHours?: boolean;
      subjectOverride?: string;
      bodyOverride?: string;
    }
  ): Promise<{ lead: LeadDTO | null; deferred?: boolean }> => {
    setLeadBusy(leadId, "Sending Email...");
    try {
      const res = await fetch("/api/outreach/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          respectBusinessHours: Boolean(options?.respectBusinessHours),
          ...(options?.subjectOverride ? { subjectOverride: options.subjectOverride } : {}),
          ...(options?.bodyOverride ? { bodyOverride: options.bodyOverride } : {}),
        }),
      });
      const data = (await readApiJson(res)) as {
        lead?: LeadDTO;
        provider?: string;
        deferred?: boolean;
        error?: string;
      };
      if (res.status === 409 && data.deferred) {
        pushToast(
          "info",
          "Paused (Client Off-Hours)",
          data.error || "Waiting for client local business hours (8:30 AM – 5:30 PM)."
        );
        return { lead: null, deferred: true };
      }
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Outreach failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `Live email sent to ${data.lead.businessName}`,
        `Delivered via ${data.provider} · Day-3 follow-up scheduled`
      );
      return { lead: data.lead };
    } catch (err) {
      pushToast("error", "Outreach Failed", err instanceof Error ? err.message : "Unknown error");
      return { lead: null };
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleOpenManualOutreachPreview = async (leadId: string) => {
    setPreviewOutreachLeadId(leadId);
  };

  const runAutoPipelineForLeads = async (targets: LeadDTO[]) => {
    if (isAutoRunning || targets.length === 0) return;

    stopAutoRef.current = false;
    setIsAutoRunning(true);
    let builtCount = 0;
    let deployedCount = 0;
    let emailedNow = 0;
    let skippedNoEmail = 0;
    let deferredOffHours = 0;

    pushToast(
      "info",
      `Full Autopilot Started (${targets.length} lead${targets.length === 1 ? "" : "s"})`,
      "Running AI Analysis → Build Website → Publish Live Demo → Outreach Email automatically."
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

        let sentEmailThisTurn = false;
        const alreadyBuilt = Boolean(current.hasGeneratedHtml || current.generatedHtml);

        // Stages 3 & 4: AI Analysis + Build Website
        if (!alreadyBuilt) {
          const built = await handleBuildLead(current.id);
          if (!built) {
            await new Promise((r) => setTimeout(r, 800));
            continue;
          }
          current = built;
          builtCount++;
        }

        if (stopAutoRef.current) break;

        // Stage 5: Publish Live Demo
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

        // Stage 6: Live Outreach Email (respects Prime Hours setting)
        if (current.emailStatus === "NOT_SENT" && !current.sequencePaused) {
          if (current.extractedEmail) {
            const sentResult = await handleSendOutreach(current.id, {
              respectBusinessHours: true,
            });
            if (sentResult.lead) {
              emailedNow++;
              sentEmailThisTurn = true;
            } else if (sentResult.deferred) {
              deferredOffHours++;
            }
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
          if (sentEmailThisTurn && sendDelaySeconds > 0) {
            const jitter = 0.85 + Math.random() * 0.3;
            const totalMs = Math.round(sendDelaySeconds * 1000 * jitter);
            const endAt = Date.now() + totalMs;
            while (Date.now() < endAt && !stopAutoRef.current) {
              const remSec = Math.max(1, Math.ceil((endAt - Date.now()) / 1000));
              setAutoProgress({
                done: i + 1,
                total: targets.length,
                currentName: `Pacing ${remSec}s · ${targets[i + 1]?.businessName ?? "Next"}`,
              });
              await new Promise((r) => setTimeout(r, 500));
            }
          } else {
            await new Promise((r) => setTimeout(r, 600));
          }
        }
      }

      if (!stopAutoRef.current) {
        const parts: string[] = [];
        if (builtCount > 0) parts.push(`${builtCount} built`);
        if (deployedCount > 0) parts.push(`${deployedCount} live`);
        if (emailedNow > 0) parts.push(`${emailedNow} emailed`);
        if (deferredOffHours > 0) parts.push(`${deferredOffHours} deferred (off-hours)`);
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
    offerType: OfferTrack;
    targetCountry: TargetCountryCode;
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
          offerType: params.offerType,
          targetCountry: params.targetCountry,
        }),
      });
      const data = (await readApiJson(res)) as {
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
      upsertManyLeadsInState(data.leads);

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
        pushToast("info", "Lead Discovery Notice", data.warning);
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
    const pending = leads.filter((l) => {
      const isBuilt = Boolean(l.hasGeneratedHtml || l.generatedHtml);
      return (
        Boolean(l.extractedEmail) &&
        !l.sequencePaused &&
        l.emailStatus !== "BOUNCED" &&
        l.emailStatus !== "UNSUBSCRIBED" &&
        (!isBuilt || !l.demoUrl || l.emailStatus === "NOT_SENT")
      );
    });
    if (pending.length === 0) {
      pushToast(
        "info",
        "All eligible leads are processed",
        "Leads without an email, paused, bounced, or opted-out are skipped automatically."
      );
      return;
    }

    // Priority: (1) live waiting for email, (2) built waiting for publish, (3) unbuilt with email
    const sorted = [...pending].sort((a, b) => {
      const score = (l: LeadDTO) => {
        if (l.demoUrl && l.emailStatus === "NOT_SENT") return 3;
        if ((l.hasGeneratedHtml || l.generatedHtml) && !l.demoUrl) return 2;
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
      const data = (await readApiJson(res)) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) throw new Error(data.error || "Could not update email");
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        email ? "Saved verified email" : "Cleared email address",
        email || "Lead email removed."
      );
    } catch (err) {
      pushToast("error", "Email Update Failed", err instanceof Error ? err.message : "Error");
    }
  };

  // Dashboard-facing sweep route (never blocked by CRON_SECRET)
  const handleRunFollowUpCron = useCallback(
    async (silent = false) => {
      setIsRunningCron(true);
      try {
        const res = await fetch("/api/outreach/sweep", { method: "POST" });
        const data = (await readApiJson(res)) as {
          processedCount?: number;
          repliesSynced?: number;
          deferredOffHours?: number;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Sequence sweep failed");
        await fetchLeads(true);
        if (!silent || (data.processedCount ?? 0) > 0 || (data.repliesSynced ?? 0) > 0) {
          const notes: string[] = [];
          if (data.processedCount) notes.push(`Sent ${data.processedCount} follow-up(s)`);
          if (data.repliesSynced) notes.push(`Synced ${data.repliesSynced} reply/replies`);
          if (data.deferredOffHours)
            notes.push(`${data.deferredOffHours} deferred (outside business hours)`);
          pushToast(
            "success",
            "Sequence Sweep Complete",
            notes.length > 0
              ? notes.join(" · ")
              : "No active leads are due for their next Day-3 / Day-6 / Day-10 touch yet."
          );
        }
      } catch (err) {
        if (!silent) {
          pushToast(
            "error",
            "Sequence Sweep Error",
            err instanceof Error ? err.message : "Error"
          );
        }
      } finally {
        setIsRunningCron(false);
      }
    },
    [fetchLeads, pushToast]
  );

  const handleSyncReplies = async () => {
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default"
    ) {
      void Notification.requestPermission().catch(() => {});
    }
    setIsSyncingReplies(true);
    try {
      const res = await fetch("/api/mail-accounts/sync-replies", { method: "POST" });
      const data = (await readApiJson(res)) as {
        checkedAccounts?: number;
        newReplies?: number;
        warnings?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to check inbox replies");
      await fetchLeads(true);
      if ((data.newReplies ?? 0) > 0) {
        pushToast(
          "success",
          `Synced ${data.newReplies} New Inbox Event${data.newReplies === 1 ? "" : "s"}!`,
          "Follow-ups updated & AI reply drafts prepared in Thread."
        );
      } else {
        pushToast(
          "info",
          `Inbox Sync Complete (${data.checkedAccounts ?? 0} mailbox)`,
          data.warnings?.[0] || "No new prospect replies in the last 14 days."
        );
      }
    } catch (err) {
      pushToast("error", "Inbox Sync Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setIsSyncingReplies(false);
    }
  };

  const handleSendNextStep = async (leadId: string): Promise<LeadDTO | null> => {
    setLeadBusy(leadId, "Sending Step...");
    try {
      const res = await fetch("/api/outreach/follow-up-hot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const data = (await readApiJson(res)) as {
        lead?: LeadDTO;
        step?: number;
        provider?: string;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Follow-up failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `Sent Threaded Step ${data.step}/4 to ${data.lead.businessName}`,
        `Delivered via ${data.provider} in same Re: thread`
      );
      return data.lead;
    } catch (err) {
      pushToast("error", "Follow-Up Failed", err instanceof Error ? err.message : "Unknown error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleFollowUpHotOpeners = async () => {
    const hotOpeners = leads.filter(
      (l) =>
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
    if (hotOpeners.length === 0 || isAutoRunning) {
      pushToast(
        "info",
        "No Hot Openers Ready",
        "All opened prospects have either replied, paused, or completed Step 4/4."
      );
      return;
    }

    stopAutoRef.current = false;
    setIsAutoRunning(true);
    let sentCount = 0;

    pushToast(
      "info",
      `Following Up ${hotOpeners.length} Hot Opener${hotOpeners.length === 1 ? "" : "s"}`,
      "Sending threaded Re: follow-ups with smart pacing."
    );

    try {
      for (let i = 0; i < hotOpeners.length; i++) {
        if (stopAutoRef.current) break;
        const target = hotOpeners[i];
        setAutoProgress({
          done: i,
          total: hotOpeners.length,
          currentName: `Step ${Math.min(4, target.sequenceStep + 1)}/4 · ${target.businessName}`,
        });
        const res = await handleSendNextStep(target.id);
        if (res) sentCount++;

        setAutoProgress({
          done: i + 1,
          total: hotOpeners.length,
          currentName: target.businessName,
        });

        if (i < hotOpeners.length - 1 && !stopAutoRef.current && sendDelaySeconds > 0) {
          const jitter = 0.85 + Math.random() * 0.3;
          const endAt = Date.now() + Math.round(sendDelaySeconds * 1000 * jitter);
          while (Date.now() < endAt && !stopAutoRef.current) {
            const remSec = Math.max(1, Math.ceil((endAt - Date.now()) / 1000));
            setAutoProgress({
              done: i + 1,
              total: hotOpeners.length,
              currentName: `Pacing ${remSec}s · ${hotOpeners[i + 1]?.businessName ?? "Next"}`,
            });
            await new Promise((r) => setTimeout(r, 500));
          }
        }
      }
      if (!stopAutoRef.current) {
        pushToast(
          "success",
          "Hot Openers Follow-Up Complete!",
          `Sent ${sentCount} of ${hotOpeners.length} threaded follow-up(s).`
        );
      }
    } finally {
      setIsAutoRunning(false);
      setAutoProgress(null);
      stopAutoRef.current = false;
    }
  };

  const handleSendDraftReply = async (
    leadId: string,
    subject: string,
    body: string,
    markMeetingBooked = false
  ) => {
    setLeadBusy(leadId, "Sending Email...");
    try {
      const res = await fetch("/api/outreach/send-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, subject, body, markMeetingBooked }),
      });
      const data = (await readApiJson(res)) as { lead?: LeadDTO; provider?: string; error?: string };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Failed to send email");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `Email Sent to ${data.lead.businessName}`,
        `Delivered in thread via ${data.provider}`
      );
    } catch (err) {
      pushToast("error", "Send Email Failed", err instanceof Error ? err.message : "Error");
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleGenerateProposal = async (
    leadId: string,
    regenerate = false
  ): Promise<{ proposalUrl: string; lead: LeadDTO } | null> => {
    setLeadBusy(leadId, "Building Proposal...");
    try {
      const res = await fetch("/api/leads/proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, regenerate }),
      });
      const data = (await readApiJson(res)) as {
        lead?: LeadDTO;
        proposalUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.lead || !data.proposalUrl) {
        throw new Error(data.error || "Proposal generation failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        `Custom Proposal Ready for ${data.lead.businessName}`,
        data.proposalUrl
      );
      return { proposalUrl: data.proposalUrl, lead: data.lead };
    } catch (err) {
      pushToast("error", "Proposal Error", err instanceof Error ? err.message : "Unknown error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleUpdateLeadPitch = async (
    leadId: string,
    updates: {
      offerType?: OfferTrack;
      targetCountry?: TargetCountryCode;
    }
  ) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = (await readApiJson(res)) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) throw new Error(data.error || "Failed to update lead pitch");
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        "Offer & Market Updated",
        "Click Rebuild with AI to regenerate the demo & pitch for this track."
      );
    } catch (err) {
      pushToast("error", "Update Failed", err instanceof Error ? err.message : "Error");
    }
  };

  const handleUpdateLeadCrm = async (
    leadId: string,
    updates: {
      dealValue?: number;
      dealStage?: DealStageOverride;
      privateNotes?: string | null;
    }
  ) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = (await readApiJson(res)) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) throw new Error(data.error || "Failed to save CRM details");
      upsertLeadInState(data.lead);
      const currency = resolveLeadCountry(data.lead.targetCountry, data.lead.city).currencySymbol;
      pushToast(
        "success",
        updates.dealStage === "WON"
          ? `Closed Won: ${data.lead.businessName}!`
          : "CRM Deal Saved",
        data.lead.dealValue
          ? `Deal value: ${currency}${data.lead.dealValue.toLocaleString()}`
          : "Pipeline stage & notes updated."
      );
    } catch (err) {
      pushToast("error", "CRM Update Failed", err instanceof Error ? err.message : "Error");
    }
  };

  const handleUpdateLeadDetails = async (leadId: string, updates: LeadDetailUpdates) => {
    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = (await readApiJson(res)) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) throw new Error(data.error || "Failed to update lead");
      upsertLeadInState(data.lead);
      if (updates.sequencePaused !== undefined) {
        pushToast(
          "info",
          updates.sequencePaused ? "Sequence Paused" : "Sequence Resumed",
          updates.sequencePaused
            ? `Automatic follow-ups paused for ${data.lead.businessName}.`
            : `Automatic follow-ups resumed for ${data.lead.businessName}.`
        );
      } else {
        pushToast("success", "Lead Updated", data.lead.businessName);
      }
    } catch (err) {
      pushToast("error", "Update Failed", err instanceof Error ? err.message : "Error");
    }
  };

  const handleVisualPolishDemo = async (
    leadId: string
  ): Promise<{ critiqueNotes: string[]; usedVisionScreenshots: boolean } | null> => {
    const targetLead = leads.find((l) => l.id === leadId);
    setLeadBusy(leadId, "Visual AI Polish...");
    try {
      let desktopScreenshotBase64: string | null = null;
      let mobileScreenshotBase64: string | null = null;

      // In LeadForge Electron Desktop App, silently render the live demo in offscreen Chromium
      // and capture real Desktop (1280x800) + Mobile (390x844) screenshots for Gemini Vision!
      const desktopBridge =
        typeof window !== "undefined"
          ? (
              window as unknown as {
                leadforgeDesktop?: {
                  isDesktop?: boolean;
                  captureDemoScreenshots?: (
                    url: string
                  ) => Promise<{ desktopScreenshotBase64?: string; mobileScreenshotBase64?: string }>;
                };
              }
            ).leadforgeDesktop
          : undefined;

      if (desktopBridge?.captureDemoScreenshots && targetLead?.slug) {
        try {
          const demoCaptureUrl = `${window.location.origin}/demo/${encodeURIComponent(targetLead.slug)}`;
          setLeadBusy(leadId, "Capturing Screenshots...");
          const shots = await desktopBridge.captureDemoScreenshots(demoCaptureUrl);
          desktopScreenshotBase64 = shots?.desktopScreenshotBase64 ?? null;
          mobileScreenshotBase64 = shots?.mobileScreenshotBase64 ?? null;
          setLeadBusy(leadId, "Gemini Vision Critic...");
        } catch {
          // Fall back gracefully to code/QA Design Critic if offscreen capture unavailable
        }
      }

      const res = await fetch("/api/leads/visual-polish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId,
          desktopScreenshotBase64,
          mobileScreenshotBase64,
        }),
      });
      const data = (await readApiJson(res)) as {
        lead?: LeadDTO;
        critiqueNotes?: string[];
        usedVisionScreenshots?: boolean;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Visual AI polish failed");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        data.usedVisionScreenshots ? "Gemini Vision Critic Applied" : "AI Design Critic Applied",
        data.critiqueNotes?.[0] || `Upgraded demo for ${data.lead.businessName}.`
      );
      return {
        critiqueNotes: data.critiqueNotes ?? [],
        usedVisionScreenshots: Boolean(data.usedVisionScreenshots),
      };
    } catch (err) {
      pushToast("error", "Visual Polish Failed", err instanceof Error ? err.message : "Error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handlePromptEditDemo = async (
    leadId: string,
    instruction: string
  ): Promise<{ summary: string } | null> => {
    setLeadBusy(leadId, "Applying Edit...");
    try {
      const res = await fetch("/api/leads/edit-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, instruction }),
      });
      const data = (await readApiJson(res)) as {
        lead?: LeadDTO;
        summary?: string;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Could not apply live prompt edit");
      }
      upsertLeadInState(data.lead);
      pushToast("success", "Demo Updated Live", data.summary || "Applied your custom prompt upgrade.");
      return { summary: data.summary || "Applied edit." };
    } catch (err) {
      pushToast("error", "Prompt Edit Failed", err instanceof Error ? err.message : "Error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

  const handleGeneratePitch = async (
    leadId: string,
    regenerate = false
  ): Promise<{ pitchUrl: string; lead: LeadDTO } | null> => {
    setLeadBusy(leadId, "Creating 25s Pitch...");
    try {
      const res = await fetch("/api/leads/pitch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId, regenerate }),
      });
      const data = (await readApiJson(res)) as {
        pitchUrl?: string;
        hasAudio?: boolean;
        lead?: LeadDTO;
        error?: string;
      };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Could not generate 25s AI pitch");
      }
      upsertLeadInState(data.lead);
      pushToast(
        "success",
        "25s AI Walkthrough Ready",
        data.hasAudio
          ? `Studio AI voice pitch ready for ${data.lead.businessName}.`
          : `Interactive voice walkthrough ready for ${data.lead.businessName}.`
      );
      return { pitchUrl: data.pitchUrl || `/pitch/${data.lead.slug}`, lead: data.lead };
    } catch (err) {
      pushToast("error", "Pitch Generation Failed", err instanceof Error ? err.message : "Error");
      return null;
    } finally {
      setLeadBusy(leadId, null);
    }
  };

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

  const handleBulkDeleteLeads = async (leadIds: string[]) => {
    if (leadIds.length === 0) return;
    try {
      const params = new URLSearchParams({ ids: leadIds.join(",") });
      const res = await fetch(`/api/leads?${params.toString()}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete selected leads");
      const removeSet = new Set(leadIds);
      setLeads((prev) => prev.filter((l) => !removeSet.has(l.id)));
      if (inspectedLeadId && removeSet.has(inspectedLeadId)) {
        setInspectedLeadId(null);
      }
      pushToast(
        "success",
        `Deleted ${leadIds.length} Lead${leadIds.length === 1 ? "" : "s"}`,
        "Removed selected leads and cleaned up tracking records."
      );
    } catch (err) {
      pushToast("error", "Bulk Delete Failed", err instanceof Error ? err.message : "Error");
    }
  };

  const inspectedLead = leads.find((l) => l.id === inspectedLeadId) ?? null;
  const previewOutreachLead = leads.find((l) => l.id === previewOutreachLeadId) ?? null;

  const missingApis: string[] = [];
  if (integrations) {
    if (integrations.aiModel === "unconfigured") missingApis.push("Gemini or OpenAI API Key");
    if (integrations.deployment === "unconfigured") missingApis.push("Vercel Token");
    if (integrations.emailSender === "unconfigured") missingApis.push("Resend or SMTP");
  }

  const builtCount = leads.filter((l) => Boolean(l.hasGeneratedHtml || l.generatedHtml)).length;
  const liveDemosCount = leads.filter((l) => Boolean(l.demoUrl)).length;
  const emailedCount = leads.filter((l) => l.emailStatus !== "NOT_SENT").length;
  const openedLeadsCount = leads.filter((l) => (l.openCount ?? 0) > 0).length;
  const clickedLeadsCount = leads.filter((l) => (l.clickCount ?? 0) > 0).length;
  const repliedCount = leads.filter(
    (l) =>
      l.emailStatus !== "BOUNCED" &&
      l.emailStatus !== "UNSUBSCRIBED" &&
      (l.replied || l.emailStatus === "REPLIED" || l.emailStatus === "MEETING_BOOKED")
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
                    ? "Stages 6–8 (Cold Outreach Email, AI Replies & Sequence Follow-Ups)."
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
        <LeadFinderPanel
          isScraping={isScraping}
          defaultOfferType={defaultOfferType}
          defaultCountry={defaultCountry}
          onGenerateLeads={handleGenerateLeads}
        />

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
              label: demoHostingMode === "vercel_api" ? "Live on Vercel" : "Live Demos",
              value: liveDemosCount,
              sub: `${builtCount} AI sites built`,
              icon: Globe,
              accent: "text-[#FB923C]",
            },
            {
              label: "Outreach Sent",
              value: emailedCount,
              sub: `${dueFollowUps} due for follow-up`,
              icon: Mail,
              accent: "text-blue-400",
            },
            {
              label: plainTextColdMode ? "Demo Visits" : "Emails Opened",
              value: plainTextColdMode ? clickedLeadsCount : openedLeadsCount,
              sub: plainTextColdMode
                ? `Plain-Text Mode · ${openedLeadsCount} legacy opens`
                : `${emailedCount > 0 ? Math.round((openedLeadsCount / emailedCount) * 100) : 0}% open · ${clickedLeadsCount} visited`,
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
              sub: "Booked & claimed",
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
              Listening for live events — run a lead search, AI build, live demo publish, or sync
              inbox replies to watch telemetry stream here.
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

        {/* Live Leads Table / Cards / Kanban */}
        <LeadTableAndCards
          leads={leads}
          isLoading={isLoading}
          isScraping={isScraping}
          busyLeadIds={busyLeadIds}
          dueFollowUps={dueFollowUps}
          demoHostingMode={demoHostingMode}
          isRunningCron={isRunningCron}
          isSyncingReplies={isSyncingReplies}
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
          onSendOutreach={handleOpenManualOutreachPreview}
          onSendNextStep={async (id) => {
            await handleSendNextStep(id);
          }}
          onDeleteLead={handleDeleteLead}
          onBulkDeleteLeads={handleBulkDeleteLeads}
          onRunFollowUpCron={() => handleRunFollowUpCron(false)}
          onSyncReplies={handleSyncReplies}
          onFollowUpHotOpeners={handleFollowUpHotOpeners}
          onRunFullAutopilot={handleRunFullAutopilot}
          onStopAutopilot={handleStopAutopilot}
          onOpenCsvImport={() => setCsvModalOpen(true)}
          onOpenAddLead={() => setAddLeadModalOpen(true)}
          onUpdateLeadCrm={handleUpdateLeadCrm}
        />
      </main>

      {/* Manual Single-Lead Creation Modal */}
      <AddLeadModal
        open={addLeadModalOpen}
        defaultOfferType={defaultOfferType}
        defaultCountry={defaultCountry}
        onClose={() => setAddLeadModalOpen(false)}
        onCreated={(lead) => {
          upsertLeadInState(lead);
          pushToast("success", `Added ${lead.businessName}`, "Ready for AI Build & Outreach.");
        }}
      />

      {/* Preview-Before-Send Modal for Manual Cold Outreach */}
      <EmailPreviewModal
        lead={previewOutreachLead}
        onClose={() => setPreviewOutreachLeadId(null)}
        onConfirmSend={async (leadId, overrides) => {
          const result = await handleSendOutreach(leadId, overrides);
          if (!result.lead) {
            throw new Error("Could not deliver outreach email. Check the notification for details.");
          }
        }}
      />

      {/* Bulk CSV / Apollo / Sales Navigator Importer Modal */}
      <CsvImportModal
        open={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
        onImported={(importedLeads, summary) => {
          upsertManyLeadsInState(importedLeads);
          pushToast(
            "success",
            `Imported ${summary.importedCount} CSV Lead${summary.importedCount === 1 ? "" : "s"}`,
            summary.duplicatesSkipped > 0
              ? `Skipped ${summary.duplicatesSkipped} duplicate(s). Ready for Autopilot!`
              : "Ready for AI Build, Live Demo & Primary-Inbox Outreach!"
          );
        }}
      />

      {/* Slide-Over Lead Inspector Drawer */}
      <LeadInspectorDrawer
        lead={inspectedLead}
        initialTab={inspectorTab}
        agencyName={agencyName}
        calendarBookingLink={calendarBookingLink}
        busyLabel={inspectedLead ? busyLeadIds[inspectedLead.id] : undefined}
        onClose={() => setInspectedLeadId(null)}
        onHydrateLeadHtml={handleHydrateLeadHtml}
        onBuildLead={async (id) => {
          await handleBuildLead(id);
        }}
        onDeployLead={async (id) => {
          await handleDeployLead(id);
        }}
        onSendOutreach={handleOpenManualOutreachPreview}
        onSendNextStep={async (id) => {
          await handleSendNextStep(id);
        }}
        onSendDraftReply={handleSendDraftReply}
        onGenerateProposal={handleGenerateProposal}
        onGeneratePitch={handleGeneratePitch}
        onVisualPolishDemo={handleVisualPolishDemo}
        onPromptEditDemo={handlePromptEditDemo}
        onUpdateEmail={handleUpdateEmail}
        onUpdateLeadPitch={handleUpdateLeadPitch}
        onUpdateLeadCrm={handleUpdateLeadCrm}
        onUpdateLeadDetails={handleUpdateLeadDetails}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-4 left-4 right-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm">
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
