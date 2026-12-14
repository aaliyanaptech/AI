"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Save,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Cpu,
  Rocket,
  Mail,
  Calendar,
  Webhook,
  Copy,
  Check,
  Loader2,
  ShieldCheck,
  ArrowRight,
  X,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { readApiJson } from "@/lib/safe-fetch";
import { GOOGLE_APPS_SCRIPT_SNIPPET } from "@/lib/sheets-sync";
import type { IntegrationStatusSummary, SettingsPayload } from "@/lib/types";
import { Navbar } from "./Navbar";

const DEFAULT_SETTINGS: SettingsPayload = {
  serperApiKey: "",
  serpApiKey: "",
  googlePlacesApiKey: "",
  openaiApiKey: "",
  geminiApiKey: "",
  groqApiKey: "",
  openRouterApiKey: "",
  ollamaBaseUrl: "",
  ollamaModel: "llama3.2",
  aiProvider: "auto",
  websiteDesignStyle: "3d_luxury",
  defaultOfferType: "website",
  defaultCountry: "us",
  outreachStyle: "permission_first",
  plainTextColdMode: true,
  emailAngle: "quick_question",
  sendInBusinessHoursOnly: false,
  agencyCaseStudies: "",
  enableMailboxRotation: false,
  sendDelaySeconds: 25,
  autoSyncReplies: true,
  alertEmail: "",
  enableEmailAlerts: true,
  demoHostingMode: "built_in",
  demoCustomBaseUrl: "",
  sheetsWebhookUrl: "",
  enableDemoAiImages: true,
  enableDemoVoiceAgent: true,
  vercelToken: "",
  vercelProjectId: "",
  smtpHost: "",
  smtpPort: 587,
  smtpUser: "",
  smtpPass: "",
  resendApiKey: "",
  fromEmail: "",
  calendarBookingLink: "",
  agencyName: "LeadForge Digital",
  senderSignature: "",
  syncToEnvFile: true,
};

interface SecretInputProps {
  label: string;
  envName: string;
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}

function SecretInput({ label, envName, value, placeholder, onChange }: SecretInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <label className="text-xs font-semibold text-zinc-200">{label}</label>
        <span className="font-mono text-[10px] text-zinc-500">{envName}</span>
      </div>
      <div className="relative">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] pl-3.5 pr-16 font-mono text-xs text-white placeholder-zinc-600 transition focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
        />
        <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
          {value.length > 0 && (
            <button
              type="button"
              onClick={() => onChange("")}
              className="rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-red-400"
              title={`Clear ${label}`}
              aria-label={`Clear ${label}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="rounded p-1 text-zinc-500 hover:bg-white/[0.06] hover:text-zinc-200"
            aria-label={`Toggle ${label} visibility`}
          >
            {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SettingsClient() {
  const [form, setForm] = useState<SettingsPayload>(DEFAULT_SETTINGS);
  const [integrations, setIntegrations] = useState<IntegrationStatusSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [vercelScan, setVercelScan] = useState<{
    totalProjects: number;
    demoProjectsCount: number;
    protectedProjectsCount: number;
    oldestDemoProjects: Array<{ id: string; name: string; createdAt: number }>;
  } | null>(null);
  const [isScanningVercel, setIsScanningVercel] = useState(false);
  const [isCleaningVercel, setIsCleaningVercel] = useState(false);
  const [vercelCleanupNote, setVercelCleanupNote] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isTestingSheets, setIsTestingSheets] = useState(false);
  const [isSyncingSheets, setIsSyncingSheets] = useState(false);
  const [sheetsNote, setSheetsNote] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [showAppsScript, setShowAppsScript] = useState(false);

  const handleSheetsSync = async (mode: "test" | "sync_all") => {
    if (mode === "test") setIsTestingSheets(true);
    else setIsSyncingSheets(true);
    setSheetsNote(null);
    try {
      const res = await fetch("/api/integrations/sheets-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          webhookUrl: form.sheetsWebhookUrl.trim(),
        }),
      });
      const data = (await readApiJson(res)) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.error || "Sheets sync failed");
      setSheetsNote({
        type: "success",
        text: data.message || "Synced successfully!",
      });
    } catch (err) {
      setSheetsNote({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to call webhook",
      });
    } finally {
      setIsTestingSheets(false);
      setIsSyncingSheets(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to load settings");
        const data = (await readApiJson(res)) as {
          settings: SettingsPayload;
          integrations: IntegrationStatusSummary;
        };
        setForm(data.settings);
        setIntegrations(data.integrations);
      } catch (err) {
        setBanner({
          type: "error",
          text: err instanceof Error ? err.message : "Could not fetch configuration",
        });
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const updateField = <K extends keyof SettingsPayload>(key: K, value: SettingsPayload[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setBanner(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await readApiJson(res)) as {
        settings?: SettingsPayload;
        integrations?: IntegrationStatusSummary;
        envSynced?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      if (data.settings) setForm(data.settings);
      if (data.integrations) setIntegrations(data.integrations);
      setBanner({
        type: "success",
        text: data.envSynced
          ? "Live API keys saved to Prisma database and synced to .env."
          : "Live API keys saved to Prisma database.",
      });
    } catch (err) {
      setBanner({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save configuration",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const copySnippet = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleScanVercelProjects = async () => {
    setIsScanningVercel(true);
    setVercelCleanupNote(null);
    try {
      const res = await fetch("/api/deploy/vercel/cleanup", { cache: "no-store" });
      const data = (await readApiJson(res)) as {
        totalProjects?: number;
        demoProjectsCount?: number;
        protectedProjectsCount?: number;
        oldestDemoProjects?: Array<{ id: string; name: string; createdAt: number }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to scan Vercel projects");
      setVercelScan({
        totalProjects: data.totalProjects ?? 0,
        demoProjectsCount: data.demoProjectsCount ?? 0,
        protectedProjectsCount: data.protectedProjectsCount ?? 0,
        oldestDemoProjects: data.oldestDemoProjects ?? [],
      });
    } catch (err) {
      setVercelCleanupNote({
        type: "error",
        text: err instanceof Error ? err.message : "Could not scan Vercel projects",
      });
    } finally {
      setIsScanningVercel(false);
    }
  };

  const handleCleanupVercelProjects = async (opts: { maxDelete: number; olderThanDays: number }) => {
    const label =
      opts.olderThanDays > 0
        ? `up to ${opts.maxDelete} LeadForge demo-* projects older than ${opts.olderThanDays} days`
        : `the oldest ${opts.maxDelete} LeadForge demo-* projects`;
    const confirmed = window.confirm(
      `Delete ${label} from your Vercel account?\n\nSafety: Only static LeadForge demo-* projects without Git repos are removed. Your main app and Git projects are never touched, and matching leads in your dashboard will auto-migrate to live /demo URLs.`
    );
    if (!confirmed) return;

    setIsCleaningVercel(true);
    setVercelCleanupNote(null);
    try {
      const res = await fetch("/api/deploy/vercel/cleanup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          maxDelete: opts.maxDelete,
          olderThanDays: opts.olderThanDays,
          migrateLeadUrls: true,
        }),
      });
      const data = (await readApiJson(res)) as {
        deletedCount?: number;
        failedCount?: number;
        remainingDemoProjects?: number;
        remainingTotalProjects?: number;
        migratedLeadsCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Cleanup failed");

      const deleted = data.deletedCount ?? 0;
      const migrated = data.migratedLeadsCount ?? 0;
      setVercelCleanupNote({
        type: "success",
        text:
          deleted > 0
            ? `Deleted ${deleted} old Vercel demo-* projects! Now at ${data.remainingTotalProjects ?? "?"} total projects (${data.remainingDemoProjects ?? 0} demo-* left)${migrated > 0 ? ` · Migrated ${migrated} leads to built-in /demo URLs` : ""}.`
            : "No matching old demo-* projects found to delete.",
      });
      await handleScanVercelProjects();
    } catch (err) {
      setVercelCleanupNote({
        type: "error",
        text: err instanceof Error ? err.message : "Cleanup failed",
      });
    } finally {
      setIsCleaningVercel(false);
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";

  return (
    <div className="obsidian-grid min-h-screen bg-[#0B0B0F]">
      <Navbar integrations={integrations} agencyName={form.agencyName} />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Live Agency Integrations &amp; API Keys
          </h1>
          <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
            All demo/mock data is disabled. Connect your real API keys below to run live scraping,
            AI site &amp; software builds, unlimited edge demos, and primary-inbox outreach in real time.
          </p>
        </div>

        {/* Active Integration Status Bar */}
        {integrations && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "Lead Discovery",
                mode: integrations.leadScraper,
                live: true,
              },
              {
                label: "AI Architect",
                mode: integrations.aiModel,
                live: integrations.aiModel !== "unconfigured",
              },
              {
                label: "Auto Go-Live",
                mode: integrations.deployment,
                live: integrations.deployment !== "unconfigured",
              },
              {
                label: "Email Delivery",
                mode: integrations.emailSender,
                live: integrations.emailSender !== "unconfigured",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-3.5"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  {item.label}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      item.live ? "bg-[#10B981]" : "bg-red-500"
                    }`}
                  />
                  <span className="font-mono text-xs font-bold uppercase text-zinc-100">
                    {item.mode.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {banner && (
          <div
            className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-medium ${
              banner.type === "success"
                ? "border-[#10B981]/40 bg-[#10B981]/10 text-emerald-200"
                : "border-red-500/40 bg-red-500/10 text-red-200"
            }`}
          >
            {banner.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="skeleton-shimmer h-40 rounded-2xl border border-white/[0.06]"
              />
            ))}
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* 1. Lead Scraping APIs */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F97316]/15 text-[#FB923C]">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    1. Live Lead Discovery (Google Maps Powered)
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Add a FREE Serper.dev key (2,500 real Google Maps searches, no card) to find
                    ANY niche like Embroidery, Roofing, Med Spa, etc. When blank, falls back to
                    OpenStreetMap live directory + website email crawling.
                  </p>
                </div>
              </div>

              <div className="mb-4 flex flex-wrap gap-2 text-[11px]">
                <a
                  href="https://serper.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-semibold text-[#34D399] hover:bg-[#10B981]/20"
                >
                  Get FREE Serper Google Maps Key (No Card · 2,500 Searches) &rarr;
                </a>
                <a
                  href="https://serpapi.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 font-semibold text-sky-300 hover:bg-sky-400/20"
                >
                  SerpApi (100/mo Free) &rarr;
                </a>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <SecretInput
                  label="Serper.dev Key (2,500 Free Google Maps)"
                  envName="SERPER_API_KEY"
                  value={form.serperApiKey}
                  placeholder="Paste Serper API key..."
                  onChange={(v) => updateField("serperApiKey", v)}
                />
                <SecretInput
                  label="Google Places API Key (Optional)"
                  envName="GOOGLE_PLACES_API_KEY"
                  value={form.googlePlacesApiKey}
                  placeholder="AIzaSy..."
                  onChange={(v) => updateField("googlePlacesApiKey", v)}
                />
                <SecretInput
                  label="SerpApi Key (Optional)"
                  envName="SERPAPI_KEY"
                  value={form.serpApiKey}
                  placeholder="serpapi_live_..."
                  onChange={(v) => updateField("serpApiKey", v)}
                />
              </div>
            </section>

            {/* 2. AI Model Configuration */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Cpu className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    2. Live AI Website Generator &amp; Sales Agent (Free High-Quota Supported!)
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Use 100% FREE Groq (up to 14,400 req/day), Gemini Free Flash-Lite/Gemma,
                    OpenRouter Free, Local Ollama (Unlimited), or OpenAI. Auto mode fails over
                    automatically if one hits a rate limit.
                  </p>
                </div>
              </div>

              <div className="mb-4 flex flex-wrap gap-2 text-[11px]">
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-semibold text-[#34D399] hover:bg-[#10B981]/20"
                >
                  Get FREE Groq Key (No Card · 14,400/day) &rarr;
                </a>
                <a
                  href="https://openrouter.ai/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 font-semibold text-sky-300 hover:bg-sky-400/20"
                >
                  Get FREE OpenRouter Key &rarr;
                </a>
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-violet-400/30 bg-violet-400/10 px-2.5 py-1 font-semibold text-violet-300 hover:bg-violet-400/20"
                >
                  Google AI Studio (Gemini) &rarr;
                </a>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <SecretInput
                  label="Groq API Key (100% Free · Fastest)"
                  envName="GROQ_API_KEY"
                  value={form.groqApiKey}
                  placeholder="gsk_..."
                  onChange={(v) => updateField("groqApiKey", v)}
                />
                <SecretInput
                  label="Gemini API Key (Flash-Lite / Gemma Free)"
                  envName="GEMINI_API_KEY"
                  value={form.geminiApiKey}
                  placeholder="AIzaSy..."
                  onChange={(v) => updateField("geminiApiKey", v)}
                />
                <SecretInput
                  label="OpenRouter API Key (Free Models)"
                  envName="OPENROUTER_API_KEY"
                  value={form.openRouterApiKey}
                  placeholder="sk-or-v1-..."
                  onChange={(v) => updateField("openRouterApiKey", v)}
                />
                <SecretInput
                  label="OpenAI API Key (Optional Paid)"
                  envName="OPENAI_API_KEY"
                  value={form.openaiApiKey}
                  placeholder="sk-proj-..."
                  onChange={(v) => updateField("openaiApiKey", v)}
                />
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">
                      Local Ollama URL (Unlimited Free on PC)
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">OLLAMA_BASE_URL</span>
                  </div>
                  <input
                    type="text"
                    value={form.ollamaBaseUrl}
                    onChange={(e) => updateField("ollamaBaseUrl", e.target.value)}
                    placeholder="http://127.0.0.1:11434"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">
                      Local Ollama Model Name
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">OLLAMA_MODEL</span>
                  </div>
                  <input
                    type="text"
                    value={form.ollamaModel}
                    onChange={(e) => updateField("ollamaModel", e.target.value)}
                    placeholder="llama3.2 or qwen2.5-coder:7b"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-200">
                    Preferred Live AI Provider
                  </label>
                  <select
                    value={form.aiProvider}
                    onChange={(e) =>
                      updateField("aiProvider", e.target.value as SettingsPayload["aiProvider"])
                    }
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="auto">Auto Failover (Groq Free &rarr; Gemini &rarr; OpenRouter &rarr; Ollama &rarr; OpenAI)</option>
                    <option value="groq">Groq Free (Llama 3.3 70B · 14,400 req/day)</option>
                    <option value="gemini">Google Gemini (Flash-Lite / Gemma Free Cascade)</option>
                    <option value="openrouter">OpenRouter Free (:free models)</option>
                    <option value="ollama">Local Ollama (Unlimited Free on PC)</option>
                    <option value="openai">OpenAI (gpt-4o-mini)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-200">
                    Demo Website Design Engine
                  </label>
                  <select
                    value={form.websiteDesignStyle}
                    onChange={(e) =>
                      updateField(
                        "websiteDesignStyle",
                        e.target.value as SettingsPayload["websiteDesignStyle"]
                      )
                    }
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="3d_luxury">
                      AI Adaptive 5-Engine Motion (Auto-Picks FROTH Morph · Motion Bento · Scroll Story · Before/After · Ambient Luxury)
                    </option>
                    <option value="clean_editorial">
                      Clean Editorial Fast (Light/Dark + Interactive Tabs &amp; Quote Calculator, No WebGL)
                    </option>
                  </select>
                  <p className="mt-1 text-[11px] text-zinc-500">
                    AI Creative Director analyzes each lead&apos;s niche &amp; presence to choose a unique animation engine, palette, layout, and quote widget.
                  </p>
                </div>
              </div>
            </section>

            {/* 3. Live Demo Hosting (Unlimited Zero-Limit Edge + Optional Vercel API) */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#10B981]/15 text-[#34D399]">
                  <Rocket className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    3. Live Demo Hosting (Unlimited Zero-Limit Edge + Vercel)
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Built-In Edge Hosting serves unlimited client demos at{" "}
                    <code className="font-mono text-emerald-300">/demo/[slug]</code> on your main
                    app with 0 extra Vercel projects and no 200-project Hobby cap.
                  </p>
                </div>
              </div>

              <div className="mb-4 grid gap-4 rounded-xl border border-[#10B981]/25 bg-[#0B0B0F] p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-emerald-200">
                    Demo Publishing Engine
                  </label>
                  <select
                    value={form.demoHostingMode}
                    onChange={(e) =>
                      updateField(
                        "demoHostingMode",
                        e.target.value as SettingsPayload["demoHostingMode"]
                      )
                    }
                    className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#14141B] px-3 text-xs text-white focus:border-[#10B981] focus:outline-none"
                  >
                    <option value="built_in">
                      Unlimited Built-In Edge Hosting (/demo/slug) — Recommended · 0 Project Limit · Instant
                    </option>
                    <option value="vercel_api">
                      Standalone Vercel Project per Lead — Legacy (200 Project Hobby Cap · Auto-Failover)
                    </option>
                  </select>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                    {form.demoHostingMode === "built_in"
                      ? "Publishes unlimited demos instantaneously with Vercel Edge CDN caching, same-origin Claim Bar, and zero Hobby project limits."
                      : "Creates a separate demo-*.vercel.app project per lead and automatically falls back to Built-In /demo hosting if Vercel hits its 200-project or daily cap."}
                  </p>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">
                      Custom Demo Hosting Base URL (Optional)
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">DEMO_BASE_URL</span>
                  </div>
                  <input
                    type="url"
                    value={form.demoCustomBaseUrl}
                    onChange={(e) => updateField("demoCustomBaseUrl", e.target.value)}
                    placeholder="https://demos.youragency.com (auto-uses current cloud URL)"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#14141B] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#10B981] focus:outline-none"
                  />
                  <p className="mt-1.5 text-[11px] text-zinc-500">
                    Leave blank on Vercel Cloud to auto-use this site&apos;s domain, or paste a
                    branded domain connected to this project (or your live cloud URL when working
                    from localhost).
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <SecretInput
                  label="Vercel Access Token (Optional for Built-In Mode)"
                  envName="VERCEL_TOKEN"
                  value={form.vercelToken}
                  placeholder="vercel_token_..."
                  onChange={(v) => updateField("vercelToken", v)}
                />
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">
                      Vercel Project ID (Optional)
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">VERCEL_PROJECT_ID</span>
                  </div>
                  <input
                    type="text"
                    value={form.vercelProjectId}
                    onChange={(e) => updateField("vercelProjectId", e.target.value)}
                    placeholder="prj_xxxxxxxxxxxxx"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>

              {/* Safe Vercel 200-Project Quota Manager */}
              <div className="mt-4 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-zinc-100">
                      Vercel 200-Project Hobby Quota Cleaner
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      Free up old static <code className="font-mono text-zinc-300">demo-*</code>{" "}
                      projects from your Vercel account in seconds. Never touches your main app or
                      Git-linked projects.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleScanVercelProjects}
                      disabled={isScanningVercel || isCleaningVercel || !form.vercelToken}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#14141B] px-3 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-[#F97316]/50 hover:text-white disabled:opacity-45"
                    >
                      {isScanningVercel ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5 text-[#FB923C]" />
                      )}
                      <span>Scan Vercel Projects</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCleanupVercelProjects({ maxDelete: 30, olderThanDays: 0 })
                      }
                      disabled={isCleaningVercel || isScanningVercel || !form.vercelToken}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/12 px-3 py-1.5 text-xs font-semibold text-red-200 transition hover:bg-red-500/20 disabled:opacity-45"
                    >
                      {isCleaningVercel ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5 text-red-400" />
                      )}
                      <span>Delete Oldest 30 demo-*</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleCleanupVercelProjects({ maxDelete: 50, olderThanDays: 14 })
                      }
                      disabled={isCleaningVercel || isScanningVercel || !form.vercelToken}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-45"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-amber-400" />
                      <span>Delete demo-* (&gt;14d)</span>
                    </button>
                  </div>
                </div>

                {vercelScan && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3 text-[11px]">
                    <span
                      className={`rounded-md border px-2 py-0.5 font-mono font-semibold ${
                        vercelScan.totalProjects >= 190
                          ? "border-red-500/40 bg-red-500/15 text-red-300"
                          : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                      }`}
                    >
                      {vercelScan.totalProjects} / 200 Vercel Projects
                    </span>
                    <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-amber-200">
                      {vercelScan.demoProjectsCount} LeadForge demo-* removable
                    </span>
                    <span className="rounded-md border border-white/[0.08] bg-[#14141B] px-2 py-0.5 font-mono text-zinc-400">
                      {vercelScan.protectedProjectsCount} protected apps untouched
                    </span>
                  </div>
                )}

                {vercelCleanupNote && (
                  <div
                    className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                      vercelCleanupNote.type === "success"
                        ? "border-[#10B981]/35 bg-[#10B981]/10 text-emerald-200"
                        : "border-red-500/35 bg-red-500/10 text-red-200"
                    }`}
                  >
                    {vercelCleanupNote.text}
                  </div>
                )}
              </div>
            </section>

            {/* 4. Email Outreach (Resend / SMTP) */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
                    <Mail className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      4. Live Cold Outreach &amp; Auto Follow-Up Email
                    </h2>
                    <p className="text-xs text-zinc-500">
                      Attach Gmail, Hostinger, Yahoo, Outlook, Zoho, iCloud, Resend, or Custom SMTP
                      with visual HTML signatures in Mailboxes, or override raw keys below.
                    </p>
                  </div>
                </div>
                <Link
                  href="/mail"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 py-2 text-xs font-bold text-white shadow-amber-glow transition hover:bg-orange-500"
                >
                  <span>Open Mailboxes &amp; Signature Studio</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mb-4 rounded-xl border border-[#10B981]/25 bg-[#0B0B0F] p-3.5">
                <label className="mb-1.5 block text-xs font-bold text-emerald-200">
                  High-Reply Cold Outreach Strategy (Email #1)
                </label>
                <select
                  value={form.outreachStyle}
                  onChange={(e) =>
                    updateField(
                      "outreachStyle",
                      e.target.value as SettingsPayload["outreachStyle"]
                    )
                  }
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#14141B] px-3 text-xs text-white focus:border-[#10B981] focus:outline-none"
                >
                    <option value="permission_first">
                      Permission-First — Zero Links in Email #1 (Highest Primary Inbox &amp; 3x Reply Rate · Demo Link Sent on Reply or Day 3 Follow-Up)
                    </option>
                    <option value="direct_demo">
                      Direct Live Demo — Include Live Demo Preview Link Immediately in Email #1 (65–95 words · Non-Spammy Human Copy)
                    </option>
                  </select>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                    {form.outreachStyle === "permission_first"
                      ? "Recommended: Uses measured live website pain points in a short ~45-word human note with zero links in Email #1. Days 3, 6 & 10 follow-ups share your live demo link inside the same Re: thread."
                      : "Includes your live demo URL directly inside the very first cold email."}
                  </p>

                {/* Primary-Inbox Deliverability & High-Reply Angle Controls */}
                <div className="mt-4 grid gap-3 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-amber-200">
                      Cold Email Opening Angle (Pattern Interrupt)
                    </label>
                    <select
                      value={form.emailAngle}
                      onChange={(e) =>
                        updateField(
                          "emailAngle",
                          e.target.value as SettingsPayload["emailAngle"]
                        )
                      }
                      className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#14141B] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                    >
                      <option value="quick_question">
                        Quick Question — 2-Line Human Opener (Highest Reply Rate · Default)
                      </option>
                      <option value="operational_hook">
                        Operational / Website Pain-Point Hook (Live Scanned Issue First)
                      </option>
                      <option value="competitor_gap">
                        Local Competitor &amp; Conversion Gap (Lost Quote/Call Angle)
                      </option>
                      <option value="auto_rotate">
                        Auto-Rotate All 3 Angles (Prevents Gmail Duplicate Fingerprinting)
                      </option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#10B981]/30 bg-[#10B981]/[0.06] p-3 text-xs">
                    <input
                      type="checkbox"
                      checked={form.plainTextColdMode}
                      onChange={(e) => updateField("plainTextColdMode", e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded accent-[#10B981]"
                    />
                    <span>
                      <strong className="block text-emerald-200">
                        Primary-Inbox Pure Plain-Text Mode (Recommended ON)
                      </strong>
                      <span className="text-[11px] leading-relaxed text-zinc-300">
                        Zero HTML cards, zero cross-domain tracking pixels &amp; zero mismatched
                        redirect links on cold outreach. Real human demo visits are still tracked
                        automatically when prospects open your live demo!
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              <div className="mb-4 grid gap-4 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-zinc-200">
                    Autopilot Send Delay (sec)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={180}
                    value={form.sendDelaySeconds}
                    onChange={(e) =>
                      updateField(
                        "sendDelaySeconds",
                        Math.max(0, Math.min(180, Number(e.target.value) || 0))
                      )
                    }
                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#14141B] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Smart jittered delay between cold emails (25s recommended) to protect deliverability.
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/[0.06] bg-[#14141B] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={form.sendInBusinessHoursOnly}
                    onChange={(e) => updateField("sendInBusinessHoursOnly", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-sky-400"
                  />
                  <span>
                    <strong className="block text-sky-200">Prime Local Hours Only</strong>
                    <span className="text-[11px] text-zinc-500">
                      Only auto-send during Mon–Fri 8:30 AM – 5:30 PM in each lead&apos;s US/CA/UK/AU/UAE timezone.
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/[0.06] bg-[#14141B] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={form.enableMailboxRotation}
                    onChange={(e) => updateField("enableMailboxRotation", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#F97316]"
                  />
                  <span>
                    <strong className="block text-zinc-200">Multi-Mailbox Rotation</strong>
                    <span className="text-[11px] text-zinc-500">
                      Round-robin across attached /mail inboxes while respecting daily caps.
                    </span>
                  </span>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/[0.06] bg-[#14141B] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={form.autoSyncReplies}
                    onChange={(e) => updateField("autoSyncReplies", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#10B981]"
                  />
                  <span>
                    <strong className="block text-zinc-200">Auto-Sync IMAP Replies</strong>
                    <span className="text-[11px] text-zinc-500">
                      Check Hostinger/IMAP Inbox before sequence sends so replied leads auto-stop.
                    </span>
                  </span>
                </label>
              </div>

              {/* Instant Hot-Lead Email Alerts (Mobile Gmail / Inbox — Zero Telegram Needed) */}
              <div className="mb-4 grid gap-4 rounded-xl border border-amber-500/25 bg-[#0B0B0F] p-4 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-white/[0.06] bg-[#14141B] p-3 text-xs">
                  <input
                    type="checkbox"
                    checked={form.enableEmailAlerts}
                    onChange={(e) => updateField("enableEmailAlerts", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#F97316]"
                  />
                  <span>
                    <strong className="block text-amber-200">
                      Instant Hot-Lead Email Alerts
                    </strong>
                    <span className="text-[11px] text-zinc-400">
                      Email your phone inbox immediately when a prospect clicks your Demo, submits
                      &ldquo;Claim This Website&rdquo;, opens 2x, or replies.
                    </span>
                  </span>
                </label>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">
                      Alert Destination Email (Mobile Gmail / Inbox)
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">ALERT_EMAIL</span>
                  </div>
                  <input
                    type="email"
                    value={form.alertEmail}
                    onChange={(e) => updateField("alertEmail", e.target.value)}
                    placeholder="smartsoftlabs7@gmail.com (defaults to active mailbox)"
                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#14141B] px-3 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Leave blank to receive alerts on your active /mail inbox.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <SecretInput
                  label="Resend API Key"
                  envName="RESEND_API_KEY"
                  value={form.resendApiKey}
                  placeholder="re_..."
                  onChange={(v) => updateField("resendApiKey", v)}
                />
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">Sender From Email</label>
                    <span className="font-mono text-[10px] text-zinc-500">FROM_EMAIL</span>
                  </div>
                  <input
                    type="email"
                    value={form.fromEmail}
                    onChange={(e) => updateField("fromEmail", e.target.value)}
                    placeholder="you@youragency.com"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">SMTP Host</label>
                    <span className="font-mono text-[10px] text-zinc-500">SMTP_HOST</span>
                  </div>
                  <input
                    type="text"
                    value={form.smtpHost}
                    onChange={(e) => updateField("smtpHost", e.target.value)}
                    placeholder="smtp.gmail.com"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">SMTP Port</label>
                    <span className="font-mono text-[10px] text-zinc-500">SMTP_PORT</span>
                  </div>
                  <input
                    type="number"
                    value={form.smtpPort}
                    onChange={(e) => updateField("smtpPort", Number(e.target.value) || 587)}
                    placeholder="587"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">SMTP Username</label>
                    <span className="font-mono text-[10px] text-zinc-500">SMTP_USER</span>
                  </div>
                  <input
                    type="text"
                    value={form.smtpUser}
                    onChange={(e) => updateField("smtpUser", e.target.value)}
                    placeholder="you@domain.com"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <SecretInput
                  label="SMTP Password / App Key"
                  envName="SMTP_PASS"
                  value={form.smtpPass}
                  placeholder="••••••••••••"
                  onChange={(v) => updateField("smtpPass", v)}
                />
              </div>
            </section>

            {/* 5. Agency Identity & Booking */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
                  <Calendar className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    5. Agency Identity &amp; Calendar Booking Link
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Used across AI-generated websites, outreach pitches, and autonomous AI booking
                    replies.
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">Agency Name</label>
                    <span className="font-mono text-[10px] text-zinc-500">AGENCY_NAME</span>
                  </div>
                  <input
                    type="text"
                    value={form.agencyName}
                    onChange={(e) => updateField("agencyName", e.target.value)}
                    placeholder="Your Agency Name"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">
                      Calendar Booking Link
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">
                      CALENDAR_BOOKING_LINK
                    </span>
                  </div>
                  <input
                    type="url"
                    value={form.calendarBookingLink}
                    onChange={(e) => updateField("calendarBookingLink", e.target.value)}
                    placeholder="https://cal.com/your-agency/15min"
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-200">
                    Default Agency Offer Track
                  </label>
                  <select
                    value={form.defaultOfferType}
                    onChange={(e) =>
                      updateField(
                        "defaultOfferType",
                        e.target.value as SettingsPayload["defaultOfferType"]
                      )
                    }
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="website">Custom Website ($499–$1,499)</option>
                    <option value="erp_system">Custom ERP &amp; Billing ($3,500–$14,500)</option>
                    <option value="ai_automation">AI Automation &amp; Agents ($1,500–$4,900)</option>
                    <option value="client_portal">Client Portal &amp; App ($2,400–$8,900)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-zinc-200">
                    Default Target Country &amp; Currency
                  </label>
                  <select
                    value={form.defaultCountry}
                    onChange={(e) =>
                      updateField(
                        "defaultCountry",
                        e.target.value as SettingsPayload["defaultCountry"]
                      )
                    }
                    className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                  >
                    <option value="us">United States ($ USD)</option>
                    <option value="ca">Canada (C$ CAD)</option>
                    <option value="gb">United Kingdom (£ GBP)</option>
                    <option value="au">Australia (A$ AUD)</option>
                    <option value="ae">United Arab Emirates (AED)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-zinc-200">Sender Signature</label>
                    <span className="font-mono text-[10px] text-zinc-500">SENDER_SIGNATURE</span>
                  </div>
                  <textarea
                    rows={3}
                    value={form.senderSignature}
                    onChange={(e) => updateField("senderSignature", e.target.value)}
                    placeholder={"Your Name\nFounder, Your Agency\nhttps://youragency.com"}
                    className="w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] p-3 text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold text-amber-200">
                      Agency Case Studies &amp; Proof Bullets (Auto-Used in Step 3 Emails &amp; Proposals)
                    </label>
                    <span className="font-mono text-[10px] text-zinc-500">CASE_STUDIES</span>
                  </div>
                  <textarea
                    rows={4}
                    value={form.agencyCaseStudies}
                    onChange={(e) => updateField("agencyCaseStudies", e.target.value)}
                    placeholder={
                      "• Built custom ERP & billing software for a 15-staff lumber supplier — saved 8 hrs/wk on manual quotes\n• Launched 24/7 AI lead receptionist for a Texas HVAC company — booked 19 extra calls in 30 days\n• Redesigned mobile site + instant quote calculator for a Toronto dental clinic — +42% bookings"
                    }
                    className="w-full rounded-xl border border-amber-500/20 bg-[#0B0B0F] p-3 text-xs text-white placeholder-zinc-600 focus:border-[#F97316] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Add 2–4 real wins or delivery stats here — AI automatically weaves the most relevant proof point into Step 3 follow-ups and custom `/proposal/[slug]` pages to build instant trust.
                  </p>
                </div>
              </div>
            </section>

            {/* 6. AI Demo Enhancements & Live Google Sheets / CRM Sync */}
            <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
              <div className="mb-4 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Webhook className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-white">
                    6. AI Demo Upgrades &amp; Live Google Sheets / CRM Webhook Sync
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Control Gemini niche hero images, the 24/7 AI Voice Receptionist button inside
                    client demos, and real-time Google Sheets / Make / Zapier CRM syncing.
                  </p>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-3.5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.enableDemoAiImages}
                    onChange={(e) => updateField("enableDemoAiImages", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#F97316]"
                  />
                  <div>
                    <span className="font-semibold text-white">
                      Custom Niche AI Hero Images (Gemini Image Gen)
                    </span>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Automatically generates a custom 16:9 editorial photograph for each business
                      niche in parallel during AI Build (requires Gemini API key).
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-3.5 text-xs">
                  <input
                    type="checkbox"
                    checked={form.enableDemoVoiceAgent}
                    onChange={(e) => updateField("enableDemoVoiceAgent", e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-[#F97316]"
                  />
                  <div>
                    <span className="font-semibold text-white">
                      Live 24/7 AI Voice Receptionist inside Client Demos
                    </span>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      Shows a &ldquo;🎙️ AI Receptionist&rdquo; button in every live demo bar so
                      prospects can speak live with a custom AI receptionist trained on their business.
                    </p>
                  </div>
                </label>
              </div>

              <div className="mt-4 rounded-xl border border-emerald-500/20 bg-[#0B0B0F] p-4">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-emerald-200">
                    Google Sheets / CRM Live Webhook URL (Apps Script, Make.com, or Zapier)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowAppsScript((v) => !v)}
                    className="text-[11px] font-semibold text-sky-400 hover:text-sky-300"
                  >
                    {showAppsScript ? "Hide Free Google Sheets Script" : "Show Free Google Sheets Script"}
                  </button>
                </div>
                <input
                  type="url"
                  value={form.sheetsWebhookUrl}
                  onChange={(e) => updateField("sheetsWebhookUrl", e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec  (or Make/Zapier webhook URL)"
                  className="h-10 w-full rounded-xl border border-white/[0.09] bg-[#14141B] px-3.5 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#10B981] focus:outline-none"
                />
                <p className="mt-1.5 text-[11px] text-zinc-400">
                  Auto-syncs every Demo Claim, Inbound Reply, and Closed Won deal in real time, or
                  push your entire pipeline to Google Sheets in 1 click below.
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isTestingSheets || !form.sheetsWebhookUrl.trim()}
                    onClick={() => void handleSheetsSync("test")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:bg-white/[0.1] disabled:opacity-45"
                  >
                    {isTestingSheets ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    <span>Test Webhook</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSyncingSheets || !form.sheetsWebhookUrl.trim()}
                    onClick={() => void handleSheetsSync("sync_all")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-45"
                  >
                    {isSyncingSheets ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>Sync All Leads to Sheet</span>
                  </button>
                </div>

                {sheetsNote && (
                  <div
                    className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
                      sheetsNote.type === "success"
                        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
                        : "border-red-500/35 bg-red-500/10 text-red-200"
                    }`}
                  >
                    {sheetsNote.text}
                  </div>
                )}

                {showAppsScript && (
                  <div className="mt-3 rounded-xl border border-white/10 bg-[#14141B] p-3">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-zinc-300">
                        Paste in Google Sheets → Extensions → Apps Script → Deploy as Web App (Anyone)
                      </span>
                      <button
                        type="button"
                        onClick={() => copySnippet("apps_script", GOOGLE_APPS_SCRIPT_SNIPPET)}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.06] px-2 py-1 text-[10px] font-semibold text-zinc-200 hover:bg-white/[0.12]"
                      >
                        {copiedKey === "apps_script" ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{copiedKey === "apps_script" ? "Copied" : "Copy Script"}</span>
                      </button>
                    </div>
                    <pre className="max-h-44 overflow-auto rounded-lg bg-[#0B0B0F] p-2.5 font-mono text-[10px] text-zinc-300">
                      {GOOGLE_APPS_SCRIPT_SNIPPET}
                    </pre>
                  </div>
                )}
              </div>
            </section>

            {/* Save Bar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#14141B] p-4 sm:flex-row sm:items-center sm:justify-between">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={form.syncToEnvFile}
                  onChange={(e) => updateField("syncToEnvFile", e.target.checked)}
                  className="h-4 w-4 rounded accent-[#F97316]"
                />
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>Also write keys to local `.env` file alongside Prisma DB</span>
              </label>

              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97316] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-amber-glow transition hover:bg-orange-500 disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Save Live Configuration</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Webhook & Cron Reference */}
        <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2.5">
            <Webhook className="h-4 w-4 text-[#F97316]" />
            <h2 className="text-sm font-bold text-white">Live Inbound Webhook &amp; Sequence Cron Endpoints</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {[
              {
                id: "webhook",
                title: "Inbound Email Reply Webhook (POST)",
                url: `${origin}/api/webhooks/email-reply`,
                desc: 'Forward live prospect replies from Resend Inbound / Mailgun / Postmark as JSON { "fromEmail", "subject", "body" }.',
              },
              {
                id: "cron",
                title: "Day 3/6/10 Sequence Cron (GET / POST)",
                url: `${origin}/api/cron/follow-up`,
                desc: "Runs daily at 14:00 UTC via vercel.json cron (and manually via Dashboard Run Sequence Sweep). Optional CRON_SECRET protects external cron calls.",
              },
            ].map((ep) => (
              <div
                key={ep.id}
                className="rounded-xl border border-white/[0.06] bg-[#0B0B0F] p-3.5 text-xs"
              >
                <p className="font-semibold text-zinc-200">{ep.title}</p>
                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#14141B] px-2.5 py-1.5 font-mono text-[11px] text-[#FB923C]">
                  <span className="truncate">{ep.url}</span>
                  <button
                    type="button"
                    onClick={() => copySnippet(ep.id, ep.url)}
                    className="shrink-0 text-zinc-400 hover:text-white"
                  >
                    {copiedKey === ep.id ? (
                      <Check className="h-3.5 w-3.5 text-[#10B981]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <p className="mt-2 text-[11px] text-zinc-500">{ep.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
