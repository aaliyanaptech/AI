"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Building2,
  MapPin,
  Map,
  Minus,
  Plus,
  Sparkles,
  Zap,
  Loader2,
  ChevronDown,
  MailCheck,
  Search,
  Check,
  Briefcase,
  Globe,
  Layers,
} from "lucide-react";
import {
  TOP_NICHE_GROUPS,
  getRegionsForCountry,
  findRegionByCode,
} from "@/lib/lead-presets";
import type { LinkedInRolePreset } from "@/lib/linkedin-scraper";
import {
  COUNTRY_PROFILES,
  OFFER_PROFILES,
  type OfferTrack,
  type TargetCountryCode,
} from "@/lib/offer-country";

type DiscoverySource = "google_maps" | "linkedin";

const COUNTRY_OPTIONS: TargetCountryCode[] = ["us", "ca", "gb", "au", "ae"];
const OFFER_OPTIONS: OfferTrack[] = ["website", "erp_system", "ai_automation", "client_portal"];

const LINKEDIN_ROLE_OPTIONS: Array<{ id: LinkedInRolePreset; label: string }> = [
  { id: "all", label: "All Decision Makers (Founder / Owner / CEO)" },
  { id: "founder_owner", label: "Founders & Owners" },
  { id: "ceo_president", label: "CEOs & Presidents" },
  { id: "doctor_practice", label: "Doctors & Practice Owners" },
  { id: "partner_director", label: "Partners & Directors" },
];

interface LeadFinderPanelProps {
  isScraping: boolean;
  defaultOfferType?: OfferTrack;
  defaultCountry?: TargetCountryCode;
  onGenerateLeads: (params: {
    category: string;
    city: string;
    count: number;
    autoPilot: boolean;
    requireEmail: boolean;
    source: DiscoverySource;
    roleFilter: LinkedInRolePreset;
    offerType: OfferTrack;
    targetCountry: TargetCountryCode;
  }) => Promise<void>;
}

type OpenMenu = "category" | "state" | "city" | null;

export function LeadFinderPanel({
  isScraping,
  defaultOfferType,
  defaultCountry,
  onGenerateLeads,
}: LeadFinderPanelProps) {
  const [source, setSource] = useState<DiscoverySource>("google_maps");
  const [roleFilter, setRoleFilter] = useState<LinkedInRolePreset>("all");
  const [targetCountry, setTargetCountry] = useState<TargetCountryCode>(defaultCountry ?? "us");
  const [offerType, setOfferType] = useState<OfferTrack>(defaultOfferType ?? "website");
  const [category, setCategory] = useState("Dental Clinic");
  const [stateCode, setStateCode] = useState("TX");
  const [city, setCity] = useState("Austin");
  const [count, setCount] = useState(10);
  const [autoPilot, setAutoPilot] = useState(true);
  const [requireEmail, setRequireEmail] = useState(true);

  const syncedDefaultsRef = useRef(false);
  useEffect(() => {
    if (syncedDefaultsRef.current) return;
    if (!defaultOfferType && !defaultCountry) return;
    syncedDefaultsRef.current = true;
    if (defaultOfferType) setOfferType(defaultOfferType);
    if (defaultCountry) {
      setTargetCountry(defaultCountry);
      const prof = COUNTRY_PROFILES[defaultCountry];
      setStateCode(prof.defaultRegionCode);
      setCity(prof.defaultCity);
    }
  }, [defaultOfferType, defaultCountry]);

  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [nicheSearch, setNicheSearch] = useState("");
  const [stateSearch, setStateSearch] = useState("");
  const [citySearch, setCitySearch] = useState("");

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const countryProfile = COUNTRY_PROFILES[targetCountry];
  const regionsForCountry = useMemo(() => getRegionsForCountry(targetCountry), [targetCountry]);

  const selectedState = useMemo(
    () => findRegionByCode(targetCountry, stateCode) ?? regionsForCountry[0],
    [targetCountry, stateCode, regionsForCountry]
  );

  const handleSelectCountry = (nextCountry: TargetCountryCode) => {
    setTargetCountry(nextCountry);
    const nextProf = COUNTRY_PROFILES[nextCountry];
    setStateCode(nextProf.defaultRegionCode);
    setCity(nextProf.defaultCity);
    setStateSearch("");
    setCitySearch("");
    setOpenMenu(null);
  };

  const filteredNicheGroups = useMemo(() => {
    const q = nicheSearch.trim().toLowerCase();
    if (!q) return TOP_NICHE_GROUPS;
    return TOP_NICHE_GROUPS.map((g) => ({
      group: g.group,
      items: g.items.filter(
        (item) => item.toLowerCase().includes(q) || g.group.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [nicheSearch]);

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return regionsForCountry;
    return regionsForCountry.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [regionsForCountry, stateSearch]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return selectedState.cities;
    return selectedState.cities.filter((c) => c.toLowerCase().includes(q));
  }, [selectedState, citySearch]);

  const handleSelectState = (newCode: string) => {
    setStateCode(newCode);
    const nextState = findRegionByCode(targetCountry, newCode);
    if (nextState && nextState.cities.length > 0) {
      setCity(nextState.cities[0]);
    }
    setStateSearch("");
    setCitySearch("");
    setOpenMenu("city");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCategory = category.trim();
    const cleanCity = city.trim();
    if (!cleanCategory || !cleanCity || isScraping) return;

    setOpenMenu(null);
    let formattedLocation = cleanCity;
    if (!cleanCity.includes(",")) {
      if (targetCountry === "us") {
        formattedLocation = `${cleanCity}, ${selectedState.code}`;
      } else if (targetCountry === "ca") {
        formattedLocation = `${cleanCity}, ${selectedState.code}, Canada`;
      } else if (targetCountry === "gb") {
        formattedLocation = `${cleanCity}, UK`;
      } else if (targetCountry === "au") {
        formattedLocation = `${cleanCity}, ${selectedState.code}, Australia`;
      } else {
        formattedLocation = `${cleanCity}, UAE`;
      }
    }

    await onGenerateLeads({
      category: cleanCategory,
      city: formattedLocation,
      count: Math.min(50, Math.max(1, count)),
      autoPilot,
      requireEmail,
      source,
      roleFilter,
      offerType,
      targetCountry,
    });
  };

  return (
    <section
      ref={panelRef}
      className="relative z-20 overflow-visible rounded-2xl border border-white/[0.08] bg-[#14141B] p-5 shadow-card-subtle sm:p-6"
    >
      {/* Subtle amber accent hairline */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] overflow-hidden rounded-t-2xl bg-gradient-to-r from-transparent via-[#F97316]/60 to-transparent" />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
            Lead Finder Control Panel
          </h1>
          <p className="text-xs text-zinc-400 sm:text-sm">
            Discover local businesses &amp; LinkedIn decision-makers, extract verified emails, build
            tailored AI demos, and launch autonomous outreach.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              requireEmail
                ? "border-[#10B981]/50 bg-[#10B981]/15 text-emerald-100"
                : "border-white/[0.08] bg-[#0B0B0F] text-zinc-300 hover:border-[#10B981]/40"
            }`}
          >
            <input
              type="checkbox"
              checked={requireEmail}
              onChange={(e) => setRequireEmail(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-zinc-600 bg-zinc-900 accent-[#10B981]"
            />
            <MailCheck
              className={`h-3.5 w-3.5 ${requireEmail ? "text-[#34D399]" : "text-zinc-500"}`}
            />
            <span>Email Only (Skip no-email leads)</span>
          </label>

          <label
            className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              autoPilot
                ? "border-[#F97316]/50 bg-[#F97316]/15 text-orange-100"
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

      {/* Discovery Source, Target Country & Multi-Offer Pitch Mode */}
      <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0B0F] p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSource("google_maps")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                source === "google_maps"
                  ? "bg-[#F97316] text-white shadow-amber-glow"
                  : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Google Maps</span>
            </button>
            <button
              type="button"
              onClick={() => setSource("linkedin")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                source === "linkedin"
                  ? "bg-[#0A66C2] text-white shadow-[0_0_20px_rgba(10,102,194,0.35)]"
                  : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              <span>LinkedIn (Founders &amp; Owners)</span>
            </button>
          </div>

          {/* Country Selector (US, Canada, UK, Australia, UAE) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              <Globe className="h-3 w-3" />
              <span>Market:</span>
            </span>
            {COUNTRY_OPTIONS.map((code) => {
              const cp = COUNTRY_PROFILES[code];
              const active = targetCountry === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSelectCountry(code)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                      : "border-white/[0.07] bg-[#14141B] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                  }`}
                >
                  {cp.shortLabel} ({cp.currencySymbol.trim()})
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.05] pt-2">
          {/* Offer Track Selector (Website / Custom ERP / AI Automation / Client Portal) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              <Layers className="h-3 w-3" />
              <span>Offer Pitch:</span>
            </span>
            {OFFER_OPTIONS.map((id) => {
              const op = OFFER_PROFILES[id];
              const active = offerType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOfferType(id)}
                  title={op.tagline}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? "border-violet-400/50 bg-violet-500/20 text-violet-100"
                      : "border-white/[0.07] bg-[#14141B] text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                  }`}
                >
                  {op.label}
                </button>
              );
            })}
          </div>

          {source === "linkedin" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Role:
              </span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as LinkedInRolePreset)}
                className="h-7 rounded-lg border border-white/[0.1] bg-[#14141B] px-2 text-[11px] font-medium text-sky-200 focus:border-[#0A66C2] focus:outline-none"
              >
                {LINKEDIN_ROLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-[minmax(200px,1.35fr)_minmax(160px,1fr)_minmax(180px,1.15fr)_132px_185px]"
      >
        {/* 1. Business Category (Top 78 Niches + Custom Input) */}
        <div className="relative">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Business Category
          </label>
          <div className="relative flex items-center">
            <Building2 className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              required
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setNicheSearch(e.target.value);
                setOpenMenu("category");
              }}
              onFocus={() => {
                setNicheSearch("");
                setOpenMenu("category");
              }}
              placeholder="Select or type any niche..."
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] pl-10 pr-9 text-sm text-white placeholder-zinc-600 transition focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
            />
            <button
              type="button"
              onClick={() => {
                setNicheSearch("");
                setOpenMenu((prev) => (prev === "category" ? null : "category"));
              }}
              aria-label="Toggle business categories"
              className="absolute right-2 rounded-md p-1 text-zinc-500 transition hover:text-zinc-200"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${openMenu === "category" ? "rotate-180 text-[#F97316]" : ""}`}
              />
            </button>
          </div>

          {openMenu === "category" && (
            <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-white/[0.12] bg-[#14141B] shadow-2xl">
              <div className="border-b border-white/[0.07] bg-[#0F0F15] p-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={nicheSearch}
                    onChange={(e) => setNicheSearch(e.target.value)}
                    placeholder="Filter 75+ top niches..."
                    className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#0B0B0F] pl-8 pr-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto p-1.5">
                {filteredNicheGroups.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (nicheSearch.trim()) setCategory(nicheSearch.trim());
                      setOpenMenu(null);
                    }}
                    className="w-full rounded-lg px-2.5 py-2 text-left text-xs text-[#FB923C] hover:bg-white/[0.05]"
                  >
                    Use custom niche: &ldquo;{nicheSearch.trim()}&rdquo;
                  </button>
                ) : (
                  filteredNicheGroups.map((group) => (
                    <div key={group.group} className="mb-1.5 last:mb-0">
                      <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                        {group.group}
                      </p>
                      {group.items.map((preset) => {
                        const active = category.toLowerCase() === preset.toLowerCase();
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setCategory(preset);
                              setNicheSearch("");
                              setOpenMenu(null);
                            }}
                            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                              active
                                ? "bg-[#F97316]/15 text-[#FB923C]"
                                : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
                            }`}
                          >
                            <span>{preset}</span>
                            {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />}
                          </button>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* 2. Target Region (US States / Canadian Provinces / UK Regions / AU / UAE) */}
        <div className="relative">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            {countryProfile.regionLabel}
          </label>
          <button
            type="button"
            onClick={() => {
              setStateSearch("");
              setOpenMenu((prev) => (prev === "state" ? null : "state"));
            }}
            className={`flex h-11 w-full items-center justify-between rounded-xl border bg-[#0B0B0F] pl-3.5 pr-3 text-left text-sm text-white transition ${
              openMenu === "state"
                ? "border-[#F97316] ring-2 ring-[#F97316]/20"
                : "border-white/[0.09] hover:border-white/20"
            }`}
          >
            <span className="flex min-w-0 items-center gap-2">
              <Map className="h-4 w-4 shrink-0 text-zinc-500" />
              <span className="truncate font-medium">{selectedState.name}</span>
              <span className="shrink-0 rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                {selectedState.code}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform ${openMenu === "state" ? "rotate-180 text-[#F97316]" : ""}`}
            />
          </button>

          {openMenu === "state" && (
            <div className="absolute left-0 right-0 z-50 mt-1.5 min-w-[220px] overflow-hidden rounded-xl border border-white/[0.12] bg-[#14141B] shadow-2xl">
              <div className="border-b border-white/[0.07] bg-[#0F0F15] p-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    autoFocus
                    value={stateSearch}
                    onChange={(e) => setStateSearch(e.target.value)}
                    placeholder={`Search ${countryProfile.regionLabel.toLowerCase()}...`}
                    className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#0B0B0F] pl-8 pr-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto p-1.5">
                {filteredStates.length === 0 ? (
                  <p className="px-2.5 py-2 text-xs text-zinc-500">No matching state</p>
                ) : (
                  filteredStates.map((st) => {
                    const active = st.code === selectedState.code;
                    return (
                      <button
                        key={st.code}
                        type="button"
                        onClick={() => handleSelectState(st.code)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          active
                            ? "bg-[#F97316]/15 text-[#FB923C]"
                            : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{st.name}</span>
                          <span className="font-mono text-[10px] text-zinc-500">{st.code}</span>
                        </span>
                        <span className="font-mono text-[10px] text-zinc-500">
                          {st.cities.length} cities
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* 3. Target City (Auto-filtered by selected State + Custom Input) */}
        <div className="relative">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Target City ({selectedState.code})
          </label>
          <div className="relative flex items-center">
            <MapPin className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              required
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setCitySearch(e.target.value);
                setOpenMenu("city");
              }}
              onFocus={() => {
                setCitySearch("");
                setOpenMenu("city");
              }}
              placeholder={`Select city in ${selectedState.name}...`}
              className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] pl-10 pr-9 text-sm text-white placeholder-zinc-600 transition focus:border-[#F97316] focus:outline-none focus:ring-2 focus:ring-[#F97316]/20"
            />
            <button
              type="button"
              onClick={() => {
                setCitySearch("");
                setOpenMenu((prev) => (prev === "city" ? null : "city"));
              }}
              aria-label="Toggle cities"
              className="absolute right-2 rounded-md p-1 text-zinc-500 transition hover:text-zinc-200"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform ${openMenu === "city" ? "rotate-180 text-[#F97316]" : ""}`}
              />
            </button>
          </div>

          {openMenu === "city" && (
            <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-white/[0.12] bg-[#14141B] shadow-2xl">
              <div className="border-b border-white/[0.07] bg-[#0F0F15] p-2">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={citySearch}
                    onChange={(e) => setCitySearch(e.target.value)}
                    placeholder={`Search cities in ${selectedState.name}...`}
                    className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#0B0B0F] pl-8 pr-2.5 text-xs text-white placeholder-zinc-500 focus:border-[#F97316] focus:outline-none"
                  />
                </div>
              </div>
              <div className="max-h-72 overflow-y-auto p-1.5">
                <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  {selectedState.name} Cities ({filteredCities.length})
                </p>
                {filteredCities.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (citySearch.trim()) setCity(citySearch.trim());
                      setOpenMenu(null);
                    }}
                    className="w-full rounded-lg px-2.5 py-2 text-left text-xs text-[#FB923C] hover:bg-white/[0.05]"
                  >
                    Use custom city: &ldquo;{citySearch.trim()}, {selectedState.code}&rdquo;
                  </button>
                ) : (
                  filteredCities.map((cityOption) => {
                    const active = city.toLowerCase() === cityOption.toLowerCase();
                    return (
                      <button
                        key={cityOption}
                        type="button"
                        onClick={() => {
                          setCity(cityOption);
                          setCitySearch("");
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition ${
                          active
                            ? "bg-[#F97316]/15 text-[#FB923C]"
                            : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span>
                          {cityOption},{" "}
                          <span className="font-mono text-[10px] text-zinc-500">
                            {selectedState.code}
                          </span>
                        </span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* 4. Number of Leads Stepper */}
        <div>
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Leads
          </label>
          <div className="flex h-11 items-center rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-1">
            <button
              type="button"
              onClick={() => setCount((c) => Math.max(1, c - 1))}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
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
              className="w-full min-w-0 bg-transparent text-center font-mono text-sm font-bold text-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setCount((c) => Math.min(50, c + 1))}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"
              aria-label="Increase lead count"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 5. Primary CTA */}
        <div className="flex items-end md:col-span-2 lg:col-span-1">
          <button
            type="submit"
            disabled={isScraping}
            className="flex h-11 w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-r from-[#F97316] to-orange-500 px-4 text-xs font-extrabold uppercase tracking-[0.1em] text-white shadow-amber-glow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isScraping ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>SCRAPING...</span>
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
