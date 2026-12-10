"use client";

import { useState } from "react";
import { readApiJson } from "@/lib/safe-fetch";
import {
  CheckCircle2,
  ExternalLink,
  CalendarCheck2,
  Sparkles,
  ShieldCheck,
  Clock,
  ArrowRight,
  Loader2,
  X,
} from "lucide-react";
import { OFFER_PROFILES, normalizeOfferTrack } from "@/lib/offer-country";
import type { LeadProposal, OfferTrack, ProposalPackage } from "@/lib/types";

interface ProposalClientProps {
  slug: string;
  businessName: string;
  category: string;
  city: string;
  offerType?: OfferTrack;
  agencyName: string;
  demoUrl: string | null;
  calendarBookingLink: string;
  proposal: LeadProposal;
}

export function ProposalClient({
  slug,
  businessName,
  category,
  city,
  offerType = "website",
  agencyName,
  demoUrl,
  calendarBookingLink,
  proposal,
}: ProposalClientProps) {
  const offer = OFFER_PROFILES[normalizeOfferTrack(offerType)];
  const demoButtonLabel =
    offer.id === "erp_system"
      ? "Open Live ERP Prototype"
      : offer.id === "ai_automation"
        ? "Test Live AI Agent Demo"
        : offer.id === "client_portal"
          ? "Open Client Portal Demo"
          : "Open Live Website Demo";
  const confirmTimelineNote =
    offer.id === "website"
      ? "your 48-hour launch checklist!"
      : `your ${offer.label.toLowerCase()} kickoff roadmap & onboarding checklist!`;
  const notesPlaceholder =
    offer.id === "website"
      ? "Domain to connect or copy changes..."
      : "Key workflows, team size, timeline, or custom requirements...";
  const [selectedPkg, setSelectedPkg] = useState<ProposalPackage | null>(null);
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedPkgName, setConfirmedPkgName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConfirmPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/demo-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          contactName,
          phone,
          note: note || `Selected ${selectedPkg.name} (${selectedPkg.price})`,
          packageName: `${selectedPkg.name} (${selectedPkg.price})`,
          source: "proposal",
        }),
      });
      const data = (await readApiJson(res)) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not submit selection");

      setConfirmedPkgName(`${selectedPkg.name} (${selectedPkg.price})`);
      setSelectedPkg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-zinc-100">
      <header className="border-b border-white/[0.08] bg-[#14141B]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#F97316] to-orange-600 text-sm font-black text-[#0B0B0F]">
              {agencyName.slice(0, 1).toUpperCase() || "S"}
            </span>
            <div>
              <p className="text-xs font-bold text-white">{agencyName}</p>
              <p className="text-[11px] text-zinc-400">Custom Client Proposal</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {demoUrl && (
              <a
                href={demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/35 bg-[#10B981]/15 px-3.5 py-2 text-xs font-bold text-[#34D399] hover:bg-[#10B981]/20"
              >
                <span>{demoButtonLabel}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {calendarBookingLink && (
              <a
                href={calendarBookingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-500"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                <span>Book 10-Min Call</span>
              </a>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-5 py-10">
        {confirmedPkgName && (
          <div className="rounded-2xl border border-[#10B981]/45 bg-[#10B981]/15 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]" />
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Package Selected: {confirmedPkgName}
                  </h2>
                  <p className="mt-1 text-xs text-emerald-100/85">
                    Our team at {agencyName} has been notified and will reach out with {confirmTimelineNote}
                  </p>
                </div>
              </div>
              {calendarBookingLink && (
                <a
                  href={calendarBookingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-4 py-2 text-xs font-extrabold text-[#0B0B0F]"
                >
                  <span>Schedule Kickoff Time</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        {/* Hero */}
        <section className="rounded-3xl border border-white/[0.08] bg-[#14141B] p-6 sm:p-9">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F97316]/35 bg-[#F97316]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#FB923C]">
            <Sparkles className="h-3 w-3" />
            <span>Prepared Exclusively for {businessName} · {city}</span>
          </span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
            {proposal.headline}
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">
            {proposal.summary}
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {proposal.painPointsSolved.map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0B0F] p-3.5 text-xs leading-relaxed text-zinc-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing Packages */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-white">Simple, Flat-Rate Options</h2>
              <p className="text-xs text-zinc-400">
                Built specifically for {businessName} ({category}) — zero hidden agency retainers required.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {proposal.packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-6 transition ${
                  pkg.recommended
                    ? "border-[#F97316]/60 bg-gradient-to-b from-[#F97316]/[0.09] to-[#14141B] shadow-amber-glow"
                    : "border-white/[0.08] bg-[#14141B]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-white">{pkg.name}</h3>
                    {pkg.badge && (
                      <span className="rounded-full bg-[#F97316] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-white">
                        {pkg.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-3 font-mono text-3xl font-black text-white">{pkg.price}</p>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{pkg.tagline}</p>

                  <div className="mt-3 inline-flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-0.5 font-mono text-[10px] text-zinc-300">
                    <Clock className="h-3 w-3 text-[#FB923C]" />
                    <span>Turnaround: {pkg.turnaround}</span>
                  </div>

                  <ul className="mt-4 space-y-2 border-t border-white/[0.07] pt-4 text-xs text-zinc-200">
                    {pkg.deliverables.map((del, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                        <span>{del}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedPkg(pkg)}
                  className={`mt-6 flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-bold transition ${
                    pkg.recommended
                      ? "bg-[#F97316] text-white hover:bg-orange-500"
                      : "border border-white/[0.12] bg-white/[0.06] text-white hover:bg-white/[0.12]"
                  }`}
                >
                  <span>Select &amp; Claim {pkg.name}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Timeline & Guarantee */}
        <section className="grid gap-5 md:grid-cols-3">
          {proposal.timelineSteps.map((step) => (
            <div
              key={step.day}
              className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-5"
            >
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#FB923C]">
                {step.day}
              </span>
              <h3 className="mt-1 text-sm font-bold text-white">{step.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{step.detail}</p>
            </div>
          ))}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#10B981]/25 bg-[#10B981]/[0.06] p-5 text-xs text-zinc-200">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#34D399]" />
            <span>{proposal.guarantee}</span>
          </div>
          <span className="font-mono text-[11px] text-zinc-400">
            Prepared by {agencyName}
          </span>
        </footer>
      </main>

      {/* Package Claim Modal */}
      {selectedPkg && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPkg(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/[0.15] bg-[#14141B] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#FB923C]">
                  {selectedPkg.price} · {selectedPkg.turnaround}
                </span>
                <h3 className="mt-0.5 text-lg font-bold text-white">
                  Claim {selectedPkg.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="rounded-lg border border-white/10 bg-[#0B0B0F] p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPackage} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="John Smith"
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Best Phone or Email
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(555) 123-4567 or you@business.com"
                  className="h-10 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-300">
                  Notes / Tweaks (Optional)
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder={notesPlaceholder}
                  className="w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] p-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
                />
              </div>
              {errorMsg && <p className="text-xs text-red-400">{errorMsg}</p>}
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#10B981] text-xs font-extrabold text-[#0B0B0F] hover:brightness-110 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Confirming...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Confirm {selectedPkg.name}</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
