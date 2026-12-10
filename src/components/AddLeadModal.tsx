"use client";

import { useState, useEffect } from "react";
import { X, PlusCircle, Loader2 } from "lucide-react";
import {
  COUNTRY_PROFILES,
  OFFER_PROFILES,
  type OfferTrack,
  type TargetCountryCode,
} from "@/lib/offer-country";
import { readApiJson } from "@/lib/safe-fetch";
import type { LeadDTO } from "@/lib/types";

interface AddLeadModalProps {
  open: boolean;
  defaultOfferType?: OfferTrack;
  defaultCountry?: TargetCountryCode;
  onClose: () => void;
  onCreated: (lead: LeadDTO) => void;
}

export function AddLeadModal({
  open,
  defaultOfferType = "website",
  defaultCountry = "us",
  onClose,
  onCreated,
}: AddLeadModalProps) {
  const [businessName, setBusinessName] = useState("");
  const [category, setCategory] = useState("Roofing Contractor");
  const [city, setCity] = useState("Austin, TX");
  const [extractedEmail, setExtractedEmail] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactTitle, setContactTitle] = useState("");
  const [phone, setPhone] = useState("");
  const [existingWebsite, setExistingWebsite] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [offerType, setOfferType] = useState<OfferTrack>(defaultOfferType);
  const [targetCountry, setTargetCountry] = useState<TargetCountryCode>(defaultCountry);
  const [dealValue, setDealValue] = useState("");
  const [privateNotes, setPrivateNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setOfferType(defaultOfferType);
    setTargetCountry(defaultCountry);
    const prof = COUNTRY_PROFILES[defaultCountry];
    setCity(`${prof.defaultCity}, ${prof.defaultRegionCode}`);
  }, [open, defaultOfferType, defaultCountry]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isSaving, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim() || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          category: category.trim() || "Local Business",
          city: city.trim() || "Austin, TX",
          extractedEmail: extractedEmail.trim(),
          contactName: contactName.trim(),
          contactTitle: contactTitle.trim(),
          phone: phone.trim(),
          existingWebsite: existingWebsite.trim(),
          linkedinUrl: linkedinUrl.trim(),
          offerType,
          targetCountry,
          dealValue: Math.max(0, Math.round(Number(dealValue) || 0)),
          privateNotes: privateNotes.trim(),
        }),
      });
      const data = (await readApiJson(res)) as { lead?: LeadDTO; error?: string };
      if (!res.ok || !data.lead) {
        throw new Error(data.error || "Could not add lead");
      }
      onCreated(data.lead);
      setBusinessName("");
      setExtractedEmail("");
      setContactName("");
      setContactTitle("");
      setPhone("");
      setExistingWebsite("");
      setLinkedinUrl("");
      setDealValue("");
      setPrivateNotes("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add lead");
    } finally {
      setIsSaving(false);
    }
  };

  const countryProfile = COUNTRY_PROFILES[targetCountry];

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-white/15 bg-[#14141B] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F97316]/15 text-[#FB923C]">
              <PlusCircle className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">Add Lead Manually</h2>
              <p className="text-xs text-zinc-400">
                Add any referral, LinkedIn contact, or inbound prospect directly into your pipeline.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Business Name *
              </label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Summit Roofing & Construction"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Category / Niche *
              </label>
              <input
                type="text"
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Roofing Contractor"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                City &amp; State/Region *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Austin, TX"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Owner / Contact Email
              </label>
              <input
                type="email"
                value={extractedEmail}
                onChange={(e) => setExtractedEmail(e.target.value)}
                placeholder="david@company.com"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Decision Maker Name
              </label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="David Grill"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Website URL (Optional)
              </label>
              <input
                type="text"
                value={existingWebsite}
                onChange={(e) => setExistingWebsite(e.target.value)}
                placeholder="https://company.com"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 (512) 555-0199"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Offer Track
              </label>
              <select
                value={offerType}
                onChange={(e) => setOfferType(e.target.value as OfferTrack)}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-violet-400 focus:outline-none"
              >
                {(Object.keys(OFFER_PROFILES) as OfferTrack[]).map((k) => (
                  <option key={k} value={k}>
                    {OFFER_PROFILES[k].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Target Country
              </label>
              <select
                value={targetCountry}
                onChange={(e) => {
                  const next = e.target.value as TargetCountryCode;
                  setTargetCountry(next);
                  setCity(`${COUNTRY_PROFILES[next].defaultCity}, ${COUNTRY_PROFILES[next].defaultRegionCode}`);
                }}
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white focus:border-emerald-400 focus:outline-none"
              >
                {(Object.keys(COUNTRY_PROFILES) as TargetCountryCode[]).map((c) => (
                  <option key={c} value={c}>
                    {COUNTRY_PROFILES[c].name} ({COUNTRY_PROFILES[c].currencySymbol.trim()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                LinkedIn Profile URL (Optional)
              </label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Est. Deal Value ({countryProfile.currencyCode})
              </label>
              <input
                type="number"
                min={0}
                step={50}
                value={dealValue}
                onChange={(e) => setDealValue(e.target.value)}
                placeholder="e.g. 2500"
                className="h-9 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#10B981] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Private Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Referred by..., looking for custom ERP..."
                className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || !businessName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <PlusCircle className="h-3.5 w-3.5" />}
              <span>{isSaving ? "Adding..." : "Add Lead"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
