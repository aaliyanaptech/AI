"use client";

import { useState } from "react";
import {
  Building2,
  MapPin,
  Minus,
  Plus,
  Sparkles,
  Zap,
  Loader2,
  ChevronDown,
  MailCheck,
} from "lucide-react";

const CATEGORY_PRESETS = [
  "Dental Clinic",
  "Roofing Contractor",
  "Specialty Coffee Shop",
  "HVAC Services",
  "Med Spa",
  "Boutique Law Firm",
  "Auto Detailing",
  "Fitness Studio",
  "Artisan Bakery",
  "Real Estate Agency",
  "Plumbing & Heating",
  "Landscaping Company",
];

const CITY_PRESETS = [
  "Austin, TX",
  "Miami, FL",
  "Denver, CO",
  "Seattle, WA",
  "Chicago, IL",
  "Brooklyn, NY",
];

interface LeadFinderPanelProps {
  isScraping: boolean;
  onGenerateLeads: (params: {
    category: string;
    city: string;
    count: number;
    autoPilot: boolean;
    requireEmail: boolean;
  }) => Promise<void>;
}

export function LeadFinderPanel({ isScraping, onGenerateLeads }: LeadFinderPanelProps) {
  const [category, setCategory] = useState("Dental Clinic");
  const [city, setCity] = useState("Austin, TX");
  const [count, setCount] = useState(10);
  const [autoPilot, setAutoPilot] = useState(true);
  const [requireEmail, setRequireEmail] = useState(true);
  const [showPresetMenu, setShowPresetMenu] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!category.trim() || !city.trim() || isScraping) return;
    await onGenerateLeads({
      category: category.trim(),
      city: city.trim(),
      count: Math.min(50, Math.max(1, count)),
      autoPilot,
      requireEmail,
    });
  };

  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6">
      {/* Subtle amber accent hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-[#F97316]/60 to-transparent" />

      <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
            Lead Finder Control Panel
          </h1>
          <p className="text-xs text-zinc-400 sm:text-sm">
            Discover local businesses without modern websites, extract emails, generate tailored AI
            demos, and launch autonomous outreach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              requireEmail
                ? "border-[#10B981]/50 bg-[#10B981]/12 text-emerald-100"
                : "border-white/[0.08] bg-[#0B0B0F] text-zinc-300 hover:border-[#10B981]/40"
            }`}
          >
            <input
              type="checkbox"
              checked={requireEmail}
              onChange={(e) => setRequireEmail(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-zinc-600 bg-zinc-900 accent-[#10B981]"
            />
            <MailCheck className={`h-3.5 w-3.5 ${requireEmail ? "text-[#34D399]" : "text-zinc-500"}`} />
            <span>Email Only (Skip no-email leads)</span>
          </label>

          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              autoPilot
                ? "border-[#F97316]/50 bg-[#F97316]/12 text-orange-100"
                : "border-white/[0.08] bg-[#0B0B0F] text-zinc-300 hover:border-[#F97316]/40"
            }`}
          >
            <input
              type="checkbox"
              checked={autoPilot}
              onChange={(e) => setAutoPilot(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-zinc-600 bg-zinc-900 accent-[#F97316]"
            />
            <Zap className={`h-3.5 w-3.5 ${autoPilot ? "text-[#F97316]" : "text-zinc-500"}`} />
            <span>Full Autopilot (Build &rarr; Live &rarr; Email)</span>
          </label>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Business Category Combo Input + Dropdown */}
        <div className="relative lg:col-span-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Business Category
          </label>
          <div className="relative flex items-center">
            <Building2 className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              required
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              onFocus={() => setShowPresetMenu(true)}
              onBlur={() => setTimeout(() => setShowPresetMenu(false), 160)}
              placeholder="e.g., Dental Clinic, Roofing, Coffee Shop"
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] pl-10 pr-9 text-sm text-white placeholder-zinc-600 transition focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
            />
            <button
              type="button"
              onClick={() => setShowPresetMenu((v) => !v)}
              aria-label="Toggle category suggestions"
              className="absolute right-2.5 rounded-md p-1 text-zinc-500 hover:text-zinc-200"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>

          {showPresetMenu && (
            <div className="absolute z-30 mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border border-white/[0.1] bg-[#14141B] p-1.5 shadow-2xl">
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                High-Converting Niches
              </p>
              {CATEGORY_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setCategory(preset);
                    setShowPresetMenu(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                    category === preset
                      ? "bg-[#F97316]/15 text-[#FB923C]"
                      : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  <span>{preset}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* City Input */}
        <div className="lg:col-span-3">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Target City
          </label>
          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g., Austin, TX"
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] pl-10 pr-3.5 text-sm text-white placeholder-zinc-600 transition focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
            />
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {CITY_PRESETS.slice(0, 4).map((presetCity) => (
              <button
                key={presetCity}
                type="button"
                onClick={() => setCity(presetCity)}
                className="rounded-md bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-zinc-500 transition hover:bg-white/[0.08] hover:text-zinc-200"
              >
                {presetCity.split(",")[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Number of Leads Stepper */}
        <div className="lg:col-span-2">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Number of Leads
          </label>
          <div className="flex h-11 items-center rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-1.5">
            <button
              type="button"
              onClick={() => setCount((c) => Math.max(1, c - 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              aria-label="Decrease lead count"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (!Number.isNaN(v)) setCount(Math.min(50, Math.max(1, v)));
              }}
              className="w-full bg-transparent text-center font-mono text-sm font-bold text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCount((c) => Math.min(50, c + 1))}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              aria-label="Increase lead count"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Primary CTA */}
        <div className="flex items-start lg:col-span-3 lg:pt-[22px]">
          <button
            type="submit"
            disabled={isScraping}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#F97316] to-orange-500 px-5 text-xs font-extrabold uppercase tracking-[0.12em] text-white shadow-amber-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isScraping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>SCRAPING LEADS...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>GENERATE LEADS</span>
              </>
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
