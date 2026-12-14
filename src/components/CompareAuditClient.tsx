"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  Mic,
  Monitor,
  Play,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { AiWebsiteAudit, DemoQaReport, WebsitePainPointAudit } from "@/lib/types";

interface CompareAuditProps {
  slug: string;
  businessName: string;
  category: string;
  city: string;
  existingWebsite: string | null;
  rating: number;
  reviewCount: number;
  agencyName: string;
  bookingLink: string;
  demoUrl: string;
  hasGeneratedHtml: boolean;
  painAudit: WebsitePainPointAudit | null;
  aiAudit: AiWebsiteAudit | null;
  demoQa: DemoQaReport | null;
}

export default function CompareAuditClient({
  slug,
  businessName,
  category,
  city,
  existingWebsite,
  rating,
  reviewCount,
  agencyName,
  bookingLink,
  demoUrl,
  hasGeneratedHtml,
  painAudit,
  aiAudit,
  demoQa,
}: CompareAuditProps) {
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  const beforeChecks = painAudit
    ? [
        {
          label: "HTTPS Security",
          ok: painAudit.hasHttps,
          detail: painAudit.hasHttps ? "HTTPS active" : "Missing SSL / Not Secure warning",
        },
        {
          label: "Mobile Viewport Ready",
          ok: painAudit.hasViewportMeta,
          detail: painAudit.hasViewportMeta ? "Viewport meta present" : "Not optimized for mobile screens",
        },
        {
          label: "Instant Quote / Contact Form",
          ok: painAudit.hasQuoteForm,
          detail: painAudit.hasQuoteForm ? "Form detected" : "No instant lead capture form",
        },
        {
          label: "Click-to-Call Button",
          ok: painAudit.hasPhoneLink,
          detail: painAudit.hasPhoneLink ? "Tel link found" : "Missing 1-tap mobile call link",
        },
        {
          label: "Page Load Speed",
          ok: (painAudit.loadTimeMs ?? 0) > 0 && (painAudit.loadTimeMs ?? 0) < 2200,
          detail:
            (painAudit.loadTimeMs ?? 0) > 0
              ? `${((painAudit.loadTimeMs ?? 0) / 1000).toFixed(1)}s server response`
              : "Unreachable / No active site",
        },
      ]
    : [
        { label: "Active Business Website", ok: false, detail: "No dedicated website detected" },
        { label: "Mobile Quote Funnel", ok: false, detail: "Customers cannot request quotes 24/7" },
        { label: "Local SEO Landing Pages", ok: false, detail: `Missing dedicated ${city} service SEO` },
      ];

  const afterHighlights = [
    "Sub-second modern HTML5 architecture (95+ Lighthouse ready)",
    "1-tap mobile Click-to-Call + interactive instant estimate funnel",
    "Built-in 24/7 AI Voice Receptionist ready to answer missed leads",
    `Tailored specifically for ${businessName} (${category} in ${city})`,
    ...(demoQa?.passed ? [`Passed Automated Visual & DOM QA (${demoQa.score}/100)`] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-zinc-100">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Top Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              Before vs After Live Upgrade Audit · {agencyName}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {businessName} — Digital Upgrade Comparison
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              {category} · {city}
              {rating > 0 ? ` · ★ ${rating} (${reviewCount} reviews)` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/pitch/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/30 bg-orange-500/10 px-3.5 py-2 text-xs font-semibold text-orange-300 hover:bg-orange-500/20"
            >
              <Play className="h-3.5 w-3.5" />
              25s Walkthrough
            </Link>
            <Link
              href={`/voice/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2 text-xs font-semibold text-violet-300 hover:bg-violet-500/20"
            >
              <Mic className="h-3.5 w-3.5" />
              AI Receptionist
            </Link>
            <Link
              href={`/proposal/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              View Scope &amp; Packages
            </Link>
            {bookingLink && (
              <a
                href={bookingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
              >
                Book 10-Min Call
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Split Comparison Grid */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* BEFORE Column */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="rounded-3xl border border-rose-500/25 bg-gradient-to-b from-rose-500/[0.07] to-[#12121A] p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-rose-400" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
                      BEFORE · CURRENT PRESENCE
                    </span>
                    <h2 className="text-base font-bold text-white">
                      {existingWebsite ? "Live Website Gaps Detected" : "No Dedicated Website Found"}
                    </h2>
                  </div>
                </div>
                {aiAudit && (
                  <span className="rounded-xl border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-300">
                    Opportunity {aiAudit.opportunityScore}/100
                  </span>
                )}
              </div>

              {existingWebsite && (
                <a
                  href={existingWebsite}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mb-4 flex items-center justify-between rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-xs text-zinc-300 hover:border-white/20 hover:text-white"
                >
                  <span className="truncate">{existingWebsite}</span>
                  <ExternalLink className="ml-2 h-3.5 w-3.5 shrink-0 text-zinc-400" />
                </a>
              )}

              <div className="space-y-2.5">
                {beforeChecks.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#0B0B0F]/80 px-3.5 py-2.5"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.ok ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div>
                        <div className="text-xs font-semibold text-white">{item.label}</div>
                        <div className="text-[11px] text-zinc-400">{item.detail}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {(painAudit?.hooks?.length || aiAudit?.issues?.length) ? (
                <div className="mt-4 rounded-2xl border border-amber-500/20 bg-amber-500/[0.06] p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Conversion Leaks Costing You Leads
                  </div>
                  <ul className="space-y-1.5 text-xs text-zinc-300">
                    {(painAudit?.hooks?.length ? painAudit.hooks : aiAudit?.issues ?? [])
                      .slice(0, 4)
                      .map((w, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                          <span>{w}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              ) : null}
            </div>

            {/* AFTER Summary Card */}
            <div className="rounded-3xl border border-emerald-500/25 bg-gradient-to-b from-emerald-500/[0.07] to-[#12121A] p-5 shadow-xl">
              <div className="mb-3 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                    AFTER · NEW CUSTOM BUILD
                  </span>
                  <h2 className="text-base font-bold text-white">What Changes on Day 1</h2>
                </div>
              </div>
              <ul className="space-y-2 text-xs text-zinc-200">
                {afterHighlights.map((h, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* AFTER Interactive Demo Column */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-emerald-500/30 bg-[#12121A] shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#171722] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  <span className="text-xs font-bold text-white">
                    AFTER: Interactive Custom Demo for {businessName}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-white/10 bg-[#0B0B0F] p-0.5">
                    <button
                      type="button"
                      onClick={() => setViewport("desktop")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        viewport === "desktop"
                          ? "bg-emerald-500 text-zinc-950"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Monitor className="h-3 w-3" />
                      Desktop
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewport("mobile")}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        viewport === "mobile"
                          ? "bg-emerald-500 text-zinc-950"
                          : "text-zinc-400 hover:text-white"
                      }`}
                    >
                      <Smartphone className="h-3 w-3" />
                      Mobile
                    </button>
                  </div>

                  <a
                    href={demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-orange-500 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-orange-400"
                  >
                    Open Fullscreen
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <div className="flex justify-center bg-[#09090D] p-3">
                {hasGeneratedHtml ? (
                  <iframe
                    src={`/demo/${encodeURIComponent(slug)}`}
                    title={`${businessName} New Custom Demo`}
                    className={`rounded-2xl border border-white/10 bg-white transition-all duration-300 ${
                      viewport === "mobile" ? "h-[680px] w-[390px] max-w-full" : "h-[680px] w-full"
                    }`}
                  />
                ) : (
                  <div className="flex h-[560px] w-full flex-col items-center justify-center p-8 text-center">
                    <p className="text-sm font-semibold text-zinc-300">
                      Build the AI demo from the LeadForge dashboard to activate the live side-by-side preview.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
