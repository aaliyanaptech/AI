"use client";

import { useState, useEffect } from "react";
import {
  X,
  Star,
  MapPin,
  Phone,
  Mail,
  Globe,
  ExternalLink,
  Code2,
  Eye,
  Monitor,
  Smartphone,
  Copy,
  Check,
  Download,
  Sparkles,
  Rocket,
  Send,
  Bot,
  User,
  CalendarCheck2,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Webhook,
  FileText,
  Clock,
  DollarSign,
  UserCheck,
  Save,
  PauseCircle,
  PlayCircle,
  Pencil,
  Ban,
  Mic,
  Play,
  Columns2,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";
import { buildObjectionPlaybook, buildWhatsAppPitchUrl } from "@/lib/lead-quality";
import {
  classifyEmailInboxType,
  COUNTRY_PROFILES,
  normalizeOfferTrack,
  OFFER_PROFILES,
  resolveLeadCountry,
  type OfferTrack,
  type TargetCountryCode,
} from "@/lib/offer-country";
import { getLeadLocalTimeInfo } from "@/lib/timezone";
import { PIPELINE_STAGES, type DealStageOverride, type LeadDTO } from "@/lib/types";
import { EmailStatusBadge } from "./LeadTableAndCards";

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

export interface LeadDetailUpdates {
  businessName?: string;
  category?: string;
  city?: string;
  phone?: string | null;
  existingWebsite?: string | null;
  contactName?: string | null;
  contactTitle?: string | null;
  linkedinUrl?: string | null;
  sequencePaused?: boolean;
  emailStatus?: "NOT_SENT" | "EMAILED" | "FOLLOW_UP_SENT" | "REPLIED" | "MEETING_BOOKED" | "BOUNCED" | "UNSUBSCRIBED";
}

interface LeadInspectorDrawerProps {
  lead: LeadDTO | null;
  initialTab?: "overview" | "website" | "thread";
  agencyName?: string;
  calendarBookingLink: string;
  busyLabel?: string;
  onClose: () => void;
  onHydrateLeadHtml?: (leadId: string) => Promise<void>;
  onBuildLead: (leadId: string) => Promise<void>;
  onDeployLead: (leadId: string) => Promise<void>;
  onSendOutreach: (leadId: string) => Promise<void>;
  onSendNextStep: (leadId: string) => Promise<void>;
  onSendDraftReply: (
    leadId: string,
    subject: string,
    body: string,
    markMeetingBooked?: boolean
  ) => Promise<void>;
  onGenerateProposal: (
    leadId: string,
    regenerate?: boolean
  ) => Promise<{ proposalUrl: string; lead: LeadDTO } | null>;
  onGeneratePitch?: (
    leadId: string,
    regenerate?: boolean
  ) => Promise<{ pitchUrl: string; lead: LeadDTO } | null>;
  onVisualPolishDemo?: (
    leadId: string
  ) => Promise<{ critiqueNotes: string[]; usedVisionScreenshots: boolean } | null>;
  onPromptEditDemo?: (
    leadId: string,
    instruction: string
  ) => Promise<{ summary: string } | null>;
  onUpdateEmail: (leadId: string, email: string) => Promise<void>;
  onUpdateLeadPitch?: (
    leadId: string,
    updates: { offerType?: OfferTrack; targetCountry?: TargetCountryCode }
  ) => Promise<void>;
  onUpdateLeadCrm?: (
    leadId: string,
    updates: {
      dealValue?: number;
      dealStage?: DealStageOverride;
      privateNotes?: string | null;
    }
  ) => Promise<void>;
  onUpdateLeadDetails?: (leadId: string, updates: LeadDetailUpdates) => Promise<void>;
}

export function LeadInspectorDrawer({
  lead,
  initialTab = "overview",
  agencyName = "LeadForge Digital",
  calendarBookingLink,
  busyLabel,
  onClose,
  onHydrateLeadHtml,
  onBuildLead,
  onDeployLead,
  onSendOutreach,
  onSendNextStep,
  onSendDraftReply,
  onGenerateProposal,
  onGeneratePitch,
  onVisualPolishDemo,
  onPromptEditDemo,
  onUpdateEmail,
  onUpdateLeadPitch,
  onUpdateLeadCrm,
  onUpdateLeadDetails,
}: LeadInspectorDrawerProps) {
  const [activeTab, setActiveTab] = useState<"overview" | "website" | "thread">(initialTab);
  const [codeView, setCodeView] = useState<"preview" | "code">("preview");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedProposal, setCopiedProposal] = useState(false);
  const [loadingHtml, setLoadingHtml] = useState(false);
  const [promptInstruction, setPromptInstruction] = useState("");
  const [isApplyingPrompt, setIsApplyingPrompt] = useState(false);
  const [isVisualPolishing, setIsVisualPolishing] = useState(false);
  const [visualCritiqueNotes, setVisualCritiqueNotes] = useState<string[]>([]);
  const [lastEditSummary, setLastEditSummary] = useState<string | null>(null);

  const [editEmail, setEditEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);

  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileBusinessName, setProfileBusinessName] = useState("");
  const [profileCategory, setProfileCategory] = useState("");
  const [profileCity, setProfileCity] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [profileWebsite, setProfileWebsite] = useState("");
  const [profileContactName, setProfileContactName] = useState("");
  const [profileContactTitle, setProfileContactTitle] = useState("");
  const [profileLinkedin, setProfileLinkedin] = useState("");

  const [crmDealValue, setCrmDealValue] = useState<string>("");
  const [crmDealStage, setCrmDealStage] = useState<DealStageOverride>("");
  const [crmPrivateNotes, setCrmPrivateNotes] = useState("");
  const [savingCrm, setSavingCrm] = useState(false);

  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [markBooked, setMarkBooked] = useState(false);
  const [sendingDraft, setSendingDraft] = useState(false);
  const [togglingPause, setTogglingPause] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
    setEditingProfile(false);
    setVisualCritiqueNotes([]);
    setLastEditSummary(null);
    setPromptInstruction("");
  }, [initialTab, lead?.id]);

  useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lead, onClose]);

  useEffect(() => {
    if (!lead || !onHydrateLeadHtml) return;
    if (lead.hasGeneratedHtml && !lead.generatedHtml) {
      let active = true;
      setLoadingHtml(true);
      void onHydrateLeadHtml(lead.id).finally(() => {
        if (active) setLoadingHtml(false);
      });
      return () => {
        active = false;
      };
    }
    setLoadingHtml(false);
  }, [lead?.id, lead?.hasGeneratedHtml, lead?.generatedHtml, onHydrateLeadHtml]);

  useEffect(() => {
    setEditEmail(lead?.extractedEmail ?? "");
    setProfileBusinessName(lead?.businessName ?? "");
    setProfileCategory(lead?.category ?? "");
    setProfileCity(lead?.city ?? "");
    setProfilePhone(lead?.phone ?? "");
    setProfileWebsite(lead?.existingWebsite ?? "");
    setProfileContactName(lead?.contactName ?? "");
    setProfileContactTitle(lead?.contactTitle ?? "");
    setProfileLinkedin(lead?.linkedinUrl ?? "");
  }, [
    lead?.id,
    lead?.extractedEmail,
    lead?.businessName,
    lead?.category,
    lead?.city,
    lead?.phone,
    lead?.existingWebsite,
    lead?.contactName,
    lead?.contactTitle,
    lead?.linkedinUrl,
  ]);

  useEffect(() => {
    setCrmDealValue(lead?.dealValue && lead.dealValue > 0 ? String(lead.dealValue) : "");
    setCrmDealStage((lead?.dealStage as DealStageOverride) ?? "");
    setCrmPrivateNotes(lead?.privateNotes ?? "");
  }, [lead?.dealValue, lead?.dealStage, lead?.privateNotes, lead?.id]);

  useEffect(() => {
    if (!lead) return;
    if (lead.draftReplySubject || lead.draftReplyBody) {
      setDraftSubject(lead.draftReplySubject ?? "");
      setDraftBody(lead.draftReplyBody ?? "");
    } else {
      const lastEmail = lead.emails[lead.emails.length - 1];
      const defaultSubject = lastEmail?.subject
        ? /^re:/i.test(lastEmail.subject)
          ? lastEmail.subject
          : `Re: ${lastEmail.subject}`
        : `Quick question for ${lead.businessName}`;
      setDraftSubject(defaultSubject);
      setDraftBody("");
    }
    setMarkBooked(false);
  }, [lead?.draftReplySubject, lead?.draftReplyBody, lead?.id, lead?.businessName, lead?.emails.length]);

  if (!lead) return null;

  const isBuilt = Boolean(lead.hasGeneratedHtml || lead.generatedHtml);
  const countryProfile = resolveLeadCountry(lead.targetCountry, lead.city);

  const webhookUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/webhooks/email-reply`
      : "/api/webhooks/email-reply";

  const copyTextSafely = async (text: string, onSuccess: () => void) => {
    try {
      await navigator.clipboard.writeText(text);
      onSuccess();
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  const handleCopyCode = async () => {
    if (!lead.generatedHtml) return;
    await copyTextSafely(lead.generatedHtml, () => {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    });
  };

  const handleCopyWebhook = async () => {
    await copyTextSafely(webhookUrl, () => {
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 1800);
    });
  };

  const handleDownloadHtml = () => {
    if (!lead.generatedHtml) return;
    const blob = new Blob([lead.generatedHtml], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${lead.slug}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEmail(true);
    try {
      await onUpdateEmail(lead.id, editEmail.trim());
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateLeadDetails || !profileBusinessName.trim()) return;
    setSavingProfile(true);
    try {
      await onUpdateLeadDetails(lead.id, {
        businessName: profileBusinessName.trim(),
        category: profileCategory.trim() || lead.category,
        city: profileCity.trim() || lead.city,
        phone: profilePhone.trim() || null,
        existingWebsite: profileWebsite.trim() || null,
        contactName: profileContactName.trim() || null,
        contactTitle: profileContactTitle.trim() || null,
        linkedinUrl: profileLinkedin.trim() || null,
      });
      setEditingProfile(false);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleTogglePause = async () => {
    if (!onUpdateLeadDetails || togglingPause) return;
    setTogglingPause(true);
    try {
      await onUpdateLeadDetails(lead.id, { sequencePaused: !lead.sequencePaused });
    } finally {
      setTogglingPause(false);
    }
  };

  const handleSaveCrm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateLeadCrm) return;
    setSavingCrm(true);
    try {
      const parsedVal = Math.max(0, Math.round(Number(crmDealValue.replace(/[^0-9.]/g, "")) || 0));
      await onUpdateLeadCrm(lead.id, {
        dealValue: parsedVal,
        dealStage: crmDealStage,
        privateNotes: crmPrivateNotes.trim() || null,
      });
    } finally {
      setSavingCrm(false);
    }
  };

  const localTime = getLeadLocalTimeInfo(lead.city, lead.targetCountry);
  const emailInboxType = classifyEmailInboxType(lead.extractedEmail, lead.contactName);
  const isSequenceActive =
    (lead.emailStatus === "EMAILED" || lead.emailStatus === "FOLLOW_UP_SENT") &&
    !lead.replied &&
    lead.sequenceStep >= 1 &&
    lead.sequenceStep < 4;
  const hasAiDraft = Boolean(lead.draftReplyBody);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
    >
      <div className="relative flex h-full w-full max-w-4xl flex-col border-l border-white/[0.09] bg-[#0B0B0F] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] bg-[#14141B] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-bold text-white">{lead.businessName}</h2>
              <EmailStatusBadge status={lead.emailStatus} paused={Boolean(lead.sequencePaused)} />
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
              <span>
                {lead.category} · {lead.city}
              </span>
              <span
                title={`Client local time (${localTime.timeZone})`}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  localTime.isPrimeBusinessHours
                    ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                    : "border-white/10 bg-white/[0.04] text-zinc-400"
                }`}
              >
                <Clock className="h-3 w-3" />
                <span>
                  {localTime.dayShort} {localTime.formattedTime} · {localTime.statusLabel}
                </span>
              </span>
              {lead.rating > 0 && (
                <span className="inline-flex items-center gap-1 text-zinc-200">
                  <Star className="h-3.5 w-3.5 fill-[#F97316] text-[#F97316]" />
                  {lead.rating.toFixed(1)} ({lead.reviewCount} reviews)
                </span>
              )}
              <span className="font-mono text-[11px] text-zinc-500">
                Stage {lead.pipelineStage}/8:{" "}
                {PIPELINE_STAGES[Math.max(0, lead.pipelineStage - 1)]?.label}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-2 text-zinc-400 transition hover:text-white"
            aria-label="Close inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Tabs + Quick Action Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] bg-[#101016] px-5 py-2.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-1">
            {[
              { id: "overview" as const, label: "AI Audit & Intel", icon: Sparkles },
              { id: "website" as const, label: "Generated Website & Code", icon: Code2 },
              {
                id: "thread" as const,
                label: `Email Thread (${lead.emails.length})`,
                icon: Mail,
              },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    activeTab === tab.id
                      ? "bg-[#F97316] text-white"
                      : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {busyLabel ? (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316]/15 px-3 py-1.5 text-xs font-semibold text-[#FB923C]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {busyLabel}
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onBuildLead(lead.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#14141B] px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#F97316]/50"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#F97316]" />
                  <span>{isBuilt ? "Rebuild with AI" : "AI Build"}</span>
                </button>
                {isBuilt && (
                  <button
                    type="button"
                    onClick={() => onDeployLead(lead.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>{lead.demoUrl ? "Republish Demo" : "Publish Demo"}</span>
                  </button>
                )}
                {lead.proposal ? (
                  <div className="inline-flex items-center gap-1">
                    <a
                      href={`/proposal/${encodeURIComponent(lead.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Open Proposal</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onGenerateProposal(lead.id, true)}
                      title="Regenerate proposal with latest offer track and market pricing"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#14141B] px-2 py-1.5 text-xs font-medium text-zinc-300 hover:border-violet-400/40 hover:text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const url = `${window.location.origin}/proposal/${encodeURIComponent(lead.slug)}`;
                        void copyTextSafely(url, () => {
                          setCopiedProposal(true);
                          setTimeout(() => setCopiedProposal(false), 1800);
                        });
                      }}
                      title="Copy client proposal link"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#14141B] px-2 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
                    >
                      {copiedProposal ? (
                        <Check className="h-3.5 w-3.5 text-[#34D399]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onGenerateProposal(lead.id, false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>1-Click Proposal</span>
                  </button>
                )}
                {isBuilt && (
                  <>
                    <a
                      href={`/compare/${encodeURIComponent(lead.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open shareable Before vs After live audit comparison page"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                    >
                      <Columns2 className="h-3.5 w-3.5" />
                      <span>Before/After</span>
                    </a>
                    <a
                      href={`/voice/${encodeURIComponent(lead.slug)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Launch 24/7 AI Voice Receptionist demo for this business"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/35 bg-fuchsia-500/15 px-2.5 py-1.5 text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25"
                    >
                      <Mic className="h-3.5 w-3.5" />
                      <span>AI Receptionist</span>
                    </a>
                    {lead.pitchScript ? (
                      <a
                        href={`/pitch/${encodeURIComponent(lead.slug)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Open 25-second personalized AI voice walkthrough page"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-orange-400/40 bg-orange-500/15 px-2.5 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
                      >
                        <Play className="h-3.5 w-3.5" />
                        <span>25s Pitch</span>
                      </a>
                    ) : (
                      onGeneratePitch && (
                        <button
                          type="button"
                          onClick={() => void onGeneratePitch(lead.id, false)}
                          title="Generate personalized 25-second AI voice walkthrough page"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-orange-400/35 bg-orange-500/12 px-2.5 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/25"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Build 25s Pitch</span>
                        </button>
                      )
                    )}
                  </>
                )}
                {(() => {
                  const waUrl = buildWhatsAppPitchUrl({
                    phone: lead.phone,
                    businessName: lead.businessName,
                    contactName: lead.contactName,
                    city: lead.city,
                    demoUrl:
                      lead.demoUrl ||
                      (typeof window !== "undefined"
                        ? `${window.location.origin}/demo/${encodeURIComponent(lead.slug)}`
                        : null),
                    agencyName,
                    targetCountry: lead.targetCountry,
                  });
                  if (!waUrl) return null;
                  return (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open 1-Click WhatsApp pitch with prefilled message"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  );
                })()}
                {onUpdateLeadDetails && isSequenceActive && (
                  <button
                    type="button"
                    disabled={togglingPause}
                    onClick={() => void handleTogglePause()}
                    title={
                      lead.sequencePaused
                        ? "Resume automatic 4-step follow-up sequence"
                        : "Pause automatic follow-ups for this lead"
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                      lead.sequencePaused
                        ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                        : "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    }`}
                  >
                    {lead.sequencePaused ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" />
                        <span>Resume Seq</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" />
                        <span>Pause Seq</span>
                      </>
                    )}
                  </button>
                )}
                {lead.demoUrl && lead.emailStatus === "NOT_SENT" && (
                  <button
                    type="button"
                    onClick={() => onSendOutreach(lead.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#F97316] px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Outreach</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Drawer Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* TAB 1: OVERVIEW & AI AUDIT */}
          {activeTab === "overview" && (
            <div className="space-y-5">
              {lead.emailStatus === "MEETING_BOOKED" && (
                <div className="flex items-start gap-3 rounded-2xl border border-[#10B981]/40 bg-[#10B981]/10 p-4">
                  <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#34D399]" />
                  <div>
                    <p className="text-sm font-bold text-[#34D399]">
                      Discovery Call Booked / Claimed
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-100/80">
                      {lead.meetingNotes || "Prospect confirmed a discovery call."}
                    </p>
                  </div>
                </div>
              )}

              {lead.emailStatus === "BOUNCED" && (
                <div className="flex items-start gap-3 rounded-2xl border border-red-500/40 bg-red-500/10 p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <div className="flex-1">
                    <p className="text-sm font-bold text-red-300">
                      Email Hard-Bounced — Sequence Auto-Stopped
                    </p>
                    <p className="mt-0.5 text-xs text-red-100/80">
                      This address failed delivery or MX verification. Replace it with a verified
                      email below and reset status to retry.
                    </p>
                  </div>
                  {onUpdateLeadDetails && (
                    <button
                      type="button"
                      onClick={() => void onUpdateLeadDetails(lead.id, { emailStatus: "NOT_SENT" })}
                      className="shrink-0 rounded-lg border border-red-400/40 bg-red-500/15 px-2.5 py-1 text-[11px] font-semibold text-red-200 hover:bg-red-500/25"
                    >
                      Reset to Not Sent
                    </button>
                  )}
                </div>
              )}

              {lead.emailStatus === "UNSUBSCRIBED" && (
                <div className="flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4">
                  <Ban className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                  <div>
                    <p className="text-sm font-bold text-rose-300">
                      Prospect Opted Out / Unsubscribed — Sequence Stopped
                    </p>
                    <p className="mt-0.5 text-xs text-rose-100/80">
                      Automatic follow-ups and cold sends are blocked to protect sender reputation.
                    </p>
                  </div>
                </div>
              )}

              {lead.sequencePaused && isSequenceActive && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  <div className="flex items-center gap-2">
                    <PauseCircle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>Auto follow-up sequence is currently paused for this lead.</span>
                  </div>
                  {onUpdateLeadDetails && (
                    <button
                      type="button"
                      onClick={() => void handleTogglePause()}
                      className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-100 hover:bg-amber-500/30"
                    >
                      Resume Now
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#14141B] p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Live Scraped Profile
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] uppercase text-zinc-400">
                        {lead.sourceProvider}
                      </span>
                      {onUpdateLeadDetails && (
                        <button
                          type="button"
                          onClick={() => setEditingProfile((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-300 hover:border-[#F97316]/40 hover:text-white"
                        >
                          <Pencil className="h-2.5 w-2.5" />
                          <span>{editingProfile ? "Cancel" : "Edit"}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {editingProfile && onUpdateLeadDetails ? (
                    <form onSubmit={handleSaveProfile} className="space-y-2 pt-1">
                      <input
                        type="text"
                        required
                        value={profileBusinessName}
                        onChange={(e) => setProfileBusinessName(e.target.value)}
                        placeholder="Business Name"
                        className="h-8 w-full rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={profileCategory}
                          onChange={(e) => setProfileCategory(e.target.value)}
                          placeholder="Category"
                          className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={profileCity}
                          onChange={(e) => setProfileCity(e.target.value)}
                          placeholder="City, State"
                          className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={profileContactName}
                          onChange={(e) => setProfileContactName(e.target.value)}
                          placeholder="Owner / Contact Name"
                          className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={profileContactTitle}
                          onChange={(e) => setProfileContactTitle(e.target.value)}
                          placeholder="Title (Owner, CEO)"
                          className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={profilePhone}
                          onChange={(e) => setProfilePhone(e.target.value)}
                          placeholder="Phone"
                          className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 text-xs text-white focus:border-[#F97316] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={profileWebsite}
                          onChange={(e) => setProfileWebsite(e.target.value)}
                          placeholder="Existing Website URL"
                          className="h-8 rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={profileLinkedin}
                        onChange={(e) => setProfileLinkedin(e.target.value)}
                        placeholder="LinkedIn URL"
                        className="h-8 w-full rounded-lg border border-white/10 bg-[#0B0B0F] px-2.5 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                      />
                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditingProfile(false)}
                          className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingProfile}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F97316] px-3 py-1 text-[11px] font-bold text-white hover:bg-orange-500 disabled:opacity-50"
                        >
                          {savingProfile ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Save className="h-3 w-3" />
                          )}
                          <span>Save Details</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-start gap-2 text-zinc-300">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span>{lead.address ?? lead.city}</span>
                      </div>
                      <div className="flex items-center gap-2 text-zinc-300">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        <span>{lead.phone ?? "Not listed"}</span>
                      </div>
                      {lead.contactName && (
                        <div className="flex items-center gap-2 text-zinc-300">
                          <User className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                          <span>
                            {lead.contactName}
                            {lead.contactTitle ? ` · ${lead.contactTitle}` : ""}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-zinc-300">
                        <Globe className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        {lead.existingWebsite ? (
                          <a
                            href={lead.existingWebsite}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate text-sky-400 hover:underline"
                          >
                            {lead.existingWebsite}
                          </a>
                        ) : (
                          <span className="text-[#FB923C]">No existing website detected</span>
                        )}
                      </div>
                      {(lead.facebookUrl || lead.instagramUrl || (lead.leadScore ?? 0) > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {(lead.leadScore ?? 0) > 0 && (
                            <span className="rounded-md border border-amber-400/35 bg-amber-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                              ★ Gold Score: {lead.leadScore}/100
                            </span>
                          )}
                          {lead.mxValid === false && (
                            <span className="rounded-md border border-red-500/40 bg-red-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-red-300">
                              Bad MX Domain
                            </span>
                          )}
                          {lead.facebookUrl && (
                            <a
                              href={lead.facebookUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-md border border-blue-500/35 bg-blue-500/12 px-2 py-0.5 text-[10px] font-semibold text-blue-300 hover:bg-blue-500/25"
                            >
                              Facebook ↗
                            </a>
                          )}
                          {lead.instagramUrl && (
                            <a
                              href={lead.instagramUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-md border border-pink-500/35 bg-pink-500/12 px-2 py-0.5 text-[10px] font-semibold text-pink-300 hover:bg-pink-500/25"
                            >
                              Instagram ↗
                            </a>
                          )}
                        </div>
                      )}
                      {lead.demoQa && (
                        <div
                          className={`mt-2 rounded-xl border p-2.5 text-[11px] ${
                            lead.demoQa.passed
                              ? "border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-200"
                              : "border-rose-500/35 bg-rose-500/[0.08] text-rose-200"
                          }`}
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span className="inline-flex items-center gap-1">
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Automated Demo QA
                            </span>
                            <span className="font-mono">
                              {lead.demoQa.score}/100 · {lead.demoQa.passed ? "PASS" : "CHECK"}
                            </span>
                          </div>
                          {lead.demoQa.warnings.length > 0 && (
                            <ul className="mt-1 space-y-0.5 text-[10px] text-rose-200/90">
                              {lead.demoQa.warnings.slice(0, 3).map((w, idx) => (
                                <li key={idx}>• {w}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                      {lead.brandDna &&
                        (lead.brandDna.brandColors.length > 0 ||
                          lead.brandDna.detectedServices.length > 0) && (
                          <div className="mt-2 rounded-xl border border-sky-500/25 bg-sky-500/[0.06] p-2.5 text-[11px] text-sky-100">
                            <div className="flex items-center justify-between font-semibold text-sky-200">
                              <span>Cloned Client Brand DNA</span>
                              {lead.brandDna.brandColors.length > 0 && (
                                <div className="flex items-center gap-1">
                                  {lead.brandDna.brandColors.map((hex) => (
                                    <span
                                      key={hex}
                                      title={hex}
                                      className="inline-block h-3.5 w-3.5 rounded-full border border-white/25"
                                      style={{ backgroundColor: hex }}
                                    />
                                  ))}
                                </div>
                              )}
                            </div>
                            {lead.brandDna.detectedServices.length > 0 && (
                              <div className="mt-1.5 flex flex-wrap gap-1">
                                {lead.brandDna.detectedServices.slice(0, 5).map((svc) => (
                                  <span
                                    key={svc}
                                    className="rounded border border-sky-400/25 bg-black/30 px-1.5 py-0.5 text-[10px] text-sky-100"
                                  >
                                    {svc}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                    </>
                  )}

                  {lead.scrapedPageTitle && (
                    <p className="rounded-lg bg-[#0B0B0F] p-2 font-mono text-[11px] text-zinc-400">
                      Scraped &lt;title&gt;: {lead.scrapedPageTitle}
                    </p>
                  )}
                  {onUpdateLeadPitch && (
                    <div className="mt-2 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-2.5">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Offer Track
                        </label>
                        <select
                          value={normalizeOfferTrack(lead.offerType)}
                          onChange={(e) =>
                            void onUpdateLeadPitch(lead.id, {
                              offerType: e.target.value as OfferTrack,
                            })
                          }
                          className="h-8 w-full rounded-lg border border-white/10 bg-[#0B0B0F] px-2 text-[11px] font-semibold text-violet-200 focus:border-violet-400 focus:outline-none"
                        >
                          {(Object.keys(OFFER_PROFILES) as OfferTrack[]).map((k) => (
                            <option key={k} value={k}>
                              {OFFER_PROFILES[k].label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Target Market
                        </label>
                        <select
                          value={countryProfile.code}
                          onChange={(e) =>
                            void onUpdateLeadPitch(lead.id, {
                              targetCountry: e.target.value as TargetCountryCode,
                            })
                          }
                          className="h-8 w-full rounded-lg border border-white/10 bg-[#0B0B0F] px-2 text-[11px] font-semibold text-emerald-200 focus:border-emerald-400 focus:outline-none"
                        >
                          {(Object.keys(COUNTRY_PROFILES) as TargetCountryCode[]).map((c) => (
                            <option key={c} value={c}>
                              {COUNTRY_PROFILES[c].name} ({COUNTRY_PROFILES[c].currencySymbol.trim()})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Verified Contact Email */}
                <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Verified Outreach Email
                    </h3>
                    {emailInboxType === "owner_direct" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-[#34D399]">
                        <UserCheck className="h-3 w-3" />
                        <span>Owner Direct</span>
                      </span>
                    )}
                    {emailInboxType === "generic_role" && (
                      <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-zinc-400">
                        Generic Inbox
                      </span>
                    )}
                  </div>
                  <form onSubmit={handleSaveEmail} className="mt-2.5 space-y-2.5">
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                      placeholder="Enter real business email (or leave blank to clear)..."
                      className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-[#F97316] focus:outline-none"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11px] text-zinc-500">
                        {lead.emailSource
                          ? `Source: ${lead.emailSource.replace(/_/g, " ")}`
                          : "No email found on website yet"}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {lead.extractedEmail && (
                          <button
                            type="button"
                            disabled={savingEmail}
                            onClick={async () => {
                              setSavingEmail(true);
                              try {
                                setEditEmail("");
                                await onUpdateEmail(lead.id, "");
                              } finally {
                                setSavingEmail(false);
                              }
                            }}
                            className="rounded-lg border border-white/10 px-2 py-1 text-[11px] text-zinc-400 hover:text-red-300"
                          >
                            Clear
                          </button>
                        )}
                        <button
                          type="submit"
                          disabled={savingEmail}
                          className="rounded-lg bg-white/[0.08] px-3 py-1 text-xs font-semibold text-zinc-100 hover:bg-white/[0.15]"
                        >
                          {savingEmail ? "Saving..." : "Save Email"}
                        </button>
                      </div>
                    </div>
                  </form>
                  {lead.demoUrl && (
                    <div className="mt-3 border-t border-white/[0.06] pt-3">
                      <a
                        href={withPreviewParam(lead.demoUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Opens with ?preview=1 so your own view does not count as a client visit"
                        className="inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-[#34D399] hover:underline"
                      >
                        <span className="truncate">Live Demo URL: {lead.demoUrl}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* CRM Deal Value, Stage & Private Notes */}
              {onUpdateLeadCrm && (
                <form
                  onSubmit={handleSaveCrm}
                  className="rounded-2xl border border-emerald-500/20 bg-[#14141B] p-4"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-[#34D399]" />
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                        CRM Deal Value, Pipeline Stage &amp; Private Notes
                      </h3>
                    </div>
                    <button
                      type="submit"
                      disabled={savingCrm}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-1 text-xs font-bold text-[#0B0B0F] transition hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {savingCrm ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>{savingCrm ? "Saving..." : "Save CRM"}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Deal Value ({countryProfile.currencyCode})
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={1000000}
                        step={50}
                        value={crmDealValue}
                        onChange={(e) => setCrmDealValue(e.target.value)}
                        placeholder={`e.g. ${OFFER_PROFILES[normalizeOfferTrack(lead.offerType)].usdProposalTiers[1]?.usd ?? 999}`}
                        className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#10B981] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Pipeline Stage Override
                      </label>
                      <select
                        value={crmDealStage}
                        onChange={(e) => setCrmDealStage(e.target.value as DealStageOverride)}
                        className="h-9 w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] px-3 text-xs font-semibold text-white focus:border-[#10B981] focus:outline-none"
                      >
                        <option value="">Auto (Tracked by Outreach &amp; Replies)</option>
                        <option value="PROPOSAL_SENT">Proposal Sent (Hot Engaged)</option>
                        <option value="WON">Closed Won (Count in Revenue)</option>
                        <option value="LOST">Closed Lost / Archived</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                        Private Agency Notes (Never sent to client)
                      </label>
                      <textarea
                        rows={2}
                        value={crmPrivateNotes}
                        onChange={(e) => setCrmPrivateNotes(e.target.value)}
                        placeholder="e.g. Owner replied interested in ERP demo — follow up Thursday 10 AM EST with custom pricing..."
                        className="w-full rounded-xl border border-white/[0.09] bg-[#0B0B0F] p-2.5 text-xs text-zinc-200 placeholder-zinc-600 focus:border-[#10B981] focus:outline-none"
                      />
                    </div>
                  </div>
                </form>
              )}

              {/* Measured Live Website Pain Points */}
              {lead.websitePainPoints && (
                <div className="rounded-2xl border border-amber-500/25 bg-[#14141B] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      Measured Live Website Pain Points (Auto-Used in Outreach Hook)
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      {lead.websitePainPoints.loadTimeMs !== null && (
                        <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-zinc-300">
                          Load {(lead.websitePainPoints.loadTimeMs / 1000).toFixed(1)}s
                        </span>
                      )}
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          lead.websitePainPoints.hasHttps
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-red-500/15 text-red-300"
                        }`}
                      >
                        {lead.websitePainPoints.hasHttps ? "HTTPS" : "No SSL"}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          lead.websitePainPoints.hasViewportMeta
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {lead.websitePainPoints.hasViewportMeta ? "Mobile Viewport" : "No Viewport"}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          lead.websitePainPoints.hasQuoteForm
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {lead.websitePainPoints.hasQuoteForm ? "Quote Form" : "No Quote Form"}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 ${
                          lead.websitePainPoints.hasPhoneLink
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {lead.websitePainPoints.hasPhoneLink ? "Click-to-Call" : "No Click-to-Call"}
                      </span>
                    </div>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-zinc-300">
                    {lead.websitePainPoints.hooks.map((hook, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316]" />
                        <span>{hook}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* AI Website Audit Card */}
              {lead.aiAudit ? (
                <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#14141B] p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#FB923C]">
                        Live AI Audit · {lead.aiAudit.modelUsed}
                      </span>
                      <h3 className="mt-0.5 text-base font-bold text-white">
                        {lead.aiAudit.headlineRecommendation}
                      </h3>
                    </div>
                    <div className="flex items-center gap-3 rounded-xl border border-[#10B981]/30 bg-[#10B981]/10 px-3.5 py-2">
                      <div>
                        <p className="font-mono text-xl font-extrabold text-[#34D399]">
                          {lead.aiAudit.opportunityScore}
                          <span className="text-xs font-normal text-zinc-400">/100</span>
                        </p>
                        <p className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                          {lead.aiAudit.estimatedConversionLift}
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-zinc-300">{lead.aiAudit.summary}</p>

                  {lead.aiAudit.animationEngine && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/30 bg-violet-500/[0.08] px-3.5 py-2.5 text-xs">
                      <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
                      <div>
                        <p className="font-bold text-violet-200">
                          AI Creative Director Engine: {lead.aiAudit.animationEngine}
                        </p>
                        {lead.aiAudit.creativeDirectionReason && (
                          <p className="mt-0.5 text-[11px] leading-relaxed text-violet-200/80">
                            {lead.aiAudit.creativeDirectionReason}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-xl border border-red-500/20 bg-red-500/[0.04] p-3.5">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-red-300">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Conversion Gaps Identified
                      </p>
                      <ul className="space-y-1.5 text-xs text-zinc-300">
                        {lead.aiAudit.issues.map((issue, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                            <span>{issue}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-[#10B981]/20 bg-[#10B981]/[0.04] p-3.5">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#34D399]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Upgrades Built Into Demo
                      </p>
                      <ul className="space-y-1.5 text-xs text-zinc-300">
                        {lead.aiAudit.improvements.map((imp, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#10B981]" />
                            <span>{imp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#14141B]/60 p-8 text-center">
                  <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#F97316]" />
                  <p className="text-sm font-semibold text-white">AI Audit &amp; Website Pending</p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Run live Gemini / OpenAI analysis to audit this business and build a bespoke
                    HTML5 landing page.
                  </p>
                  <button
                    type="button"
                    onClick={() => onBuildLead(lead.id)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold text-white hover:bg-orange-500"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Analyze &amp; Build Custom Website</span>
                  </button>
                </div>
              )}

              {lead.reviewsSummary.length > 0 && (
                <div className="rounded-2xl border border-white/[0.07] bg-[#14141B] p-4">
                  <h3 className="mb-3 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Real Google Reviews Used
                  </h3>
                  <div className="grid gap-3 md:grid-cols-3">
                    {lead.reviewsSummary.map((r, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-white/[0.05] bg-[#0B0B0F] p-3 text-xs"
                      >
                        <div className="mb-1 flex items-center justify-between">
                          <span className="font-semibold text-zinc-200">{r.author}</span>
                          <span className="text-[#F97316]">{"★".repeat(r.rating)}</span>
                        </div>
                        <p className="leading-relaxed text-zinc-400">“{r.text}”</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: GENERATED WEBSITE PREVIEW & SOURCE CODE */}
          {activeTab === "website" && (
            <div className="space-y-4">
              {!isBuilt ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#14141B] p-12 text-center">
                  <Code2 className="mx-auto mb-3 h-7 w-7 text-[#F97316]" />
                  <h3 className="text-sm font-bold text-white">No Generated Website Yet</h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Use your connected Gemini or OpenAI key to generate a bespoke HTML5 website for{" "}
                    {lead.businessName}.
                  </p>
                  <button
                    type="button"
                    onClick={() => onBuildLead(lead.id)}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Build Website Now</span>
                  </button>
                </div>
              ) : !lead.generatedHtml ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/[0.08] bg-[#14141B] p-14 text-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
                  <p className="text-xs text-zinc-400">
                    {loadingHtml
                      ? "Loading generated HTML5 source on demand..."
                      : "Click below to load the full HTML5 demo preview."}
                  </p>
                  {!loadingHtml && onHydrateLeadHtml && (
                    <button
                      type="button"
                      onClick={() => {
                        setLoadingHtml(true);
                        void onHydrateLeadHtml(lead.id).finally(() => setLoadingHtml(false));
                      }}
                      className="rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      Load Preview
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#14141B] p-2.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCodeView("preview")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          codeView === "preview"
                            ? "bg-white/[0.1] text-white"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Live Preview</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCodeView("code")}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          codeView === "code"
                            ? "bg-white/[0.1] text-white"
                            : "text-zinc-400 hover:text-zinc-200"
                        }`}
                      >
                        <Code2 className="h-3.5 w-3.5" />
                        <span>HTML5 Code</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {codeView === "preview" && (
                        <div className="flex rounded-lg border border-white/[0.08] bg-[#0B0B0F] p-0.5">
                          <button
                            type="button"
                            onClick={() => setViewport("desktop")}
                            className={`rounded-md p-1.5 ${
                              viewport === "desktop"
                                ? "bg-white/[0.1] text-white"
                                : "text-zinc-500"
                            }`}
                            title="Desktop preview"
                          >
                            <Monitor className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewport("mobile")}
                            className={`rounded-md p-1.5 ${
                              viewport === "mobile"
                                ? "bg-white/[0.1] text-white"
                                : "text-zinc-500"
                            }`}
                            title="Mobile preview"
                          >
                            <Smartphone className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0B0F] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#10B981]" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy HTML</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleDownloadHtml}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0B0B0F] px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>.html</span>
                      </button>

                      {onVisualPolishDemo && (
                        <button
                          type="button"
                          disabled={isVisualPolishing || Boolean(busyLabel)}
                          onClick={async () => {
                            setIsVisualPolishing(true);
                            setLastEditSummary(null);
                            try {
                              const res = await onVisualPolishDemo(lead.id);
                              if (res?.critiqueNotes?.length) {
                                setVisualCritiqueNotes(res.critiqueNotes);
                              }
                            } finally {
                              setIsVisualPolishing(false);
                            }
                          }}
                          title="Captures real Desktop & Mobile screenshots (on Desktop App) and runs Gemini Vision + AI Design Critic to visually upgrade this website"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/40 bg-violet-500/15 px-2.5 py-1.5 text-xs font-bold text-violet-200 transition hover:bg-violet-500/25 disabled:opacity-50"
                        >
                          {isVisualPolishing ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>{isVisualPolishing ? "Analyzing..." : "AI Visual Polish"}</span>
                        </button>
                      )}

                      <a
                        href={withPreviewParam(
                          lead.demoUrl || `/preview/${encodeURIComponent(lead.slug)}`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Opens with ?preview=1 so your view does not count as a client visit"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#10B981] px-2.5 py-1.5 text-xs font-bold text-[#0B0B0F]"
                      >
                        <span>{lead.demoUrl ? "Open Live Demo" : "Open Tab"}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>

                  {/* 1-Click "Improve with Prompt" Live Editor */}
                  {onPromptEditDemo && (
                    <div className="space-y-2 rounded-2xl border border-orange-500/25 bg-[#14141B] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                          ✨ Improve Demo with 1-Line Prompt (Live 6s Edit)
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {[
                            "Add a 24/7 emergency same-day ribbon at top",
                            "Make hero brighter with higher contrast CTAs",
                            "Switch brand accent color to luxury navy blue",
                            `Highlight ${lead.city} local guarantee in hero`,
                          ].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setPromptInstruction(preset)}
                              className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-zinc-300 hover:border-orange-400/40 hover:text-white"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!promptInstruction.trim() || isApplyingPrompt) return;
                          setIsApplyingPrompt(true);
                          setLastEditSummary(null);
                          try {
                            const res = await onPromptEditDemo(lead.id, promptInstruction.trim());
                            if (res?.summary) {
                              setLastEditSummary(res.summary);
                              setPromptInstruction("");
                            }
                          } finally {
                            setIsApplyingPrompt(false);
                          }
                        }}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={promptInstruction}
                          onChange={(e) => setPromptInstruction(e.target.value)}
                          placeholder="e.g. Change hero accent to emerald green, make CTA bolder, add same-day quote badge..."
                          className="h-9 min-w-[220px] flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs text-white placeholder-zinc-500 focus:border-[#F97316] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isApplyingPrompt || !promptInstruction.trim()}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#F97316] px-4 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50"
                        >
                          {isApplyingPrompt ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5" />
                          )}
                          <span>{isApplyingPrompt ? "Upgrading..." : "Apply Edit"}</span>
                        </button>
                      </form>
                      {lastEditSummary && (
                        <p className="text-[11px] font-medium text-emerald-300">
                          ✓ {lastEditSummary}
                        </p>
                      )}
                      {visualCritiqueNotes.length > 0 && (
                        <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.07] p-2.5 text-[11px] text-violet-100">
                          <div className="mb-1 font-bold text-violet-200">
                            AI Visual Critique Applied:
                          </div>
                          <ul className="space-y-0.5 text-violet-200/90">
                            {visualCritiqueNotes.map((note, idx) => (
                              <li key={idx}>• {note}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}

                  {codeView === "preview" ? (
                    <div className="flex justify-center overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#14141B] p-3">
                      <iframe
                        title={`${lead.businessName} generated website`}
                        srcDoc={lead.generatedHtml}
                        sandbox="allow-scripts allow-forms allow-popups"
                        className={`h-[580px] rounded-xl border border-white/[0.1] bg-white transition-all ${
                          viewport === "mobile" ? "w-[390px] max-w-full" : "w-full"
                        }`}
                      />
                    </div>
                  ) : (
                    <pre className="max-h-[580px] overflow-auto rounded-2xl border border-white/[0.08] bg-[#14141B] p-4 font-mono text-[11px] leading-relaxed text-zinc-300">
                      <code>{lead.generatedHtml}</code>
                    </pre>
                  )}
                </>
              )}
            </div>
          )}

          {/* TAB 3: LIVE EMAIL CONVERSATION THREAD */}
          {activeTab === "thread" && (
            <div className="space-y-5">
              {/* Threaded 4-Step Quick Action Bar */}
              {!lead.replied &&
                !lead.sequencePaused &&
                lead.emailStatus !== "REPLIED" &&
                lead.emailStatus !== "MEETING_BOOKED" &&
                lead.emailStatus !== "BOUNCED" &&
                lead.emailStatus !== "UNSUBSCRIBED" &&
                lead.demoUrl &&
                lead.extractedEmail &&
                lead.sequenceStep >= 1 &&
                lead.sequenceStep < 4 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/[0.07] p-4">
                    <div className="text-xs">
                      <p className="font-bold text-amber-200">
                        4-Step Sequence Progress: Step {lead.sequenceStep}/4 Sent
                      </p>
                      <p className="mt-0.5 text-zinc-400">
                        Send Step {lead.sequenceStep + 1}/4 inside this same email thread (Re: +
                        In-Reply-To headers).
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={Boolean(busyLabel)}
                      onClick={() => onSendNextStep(lead.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Send Sequence Step {lead.sequenceStep + 1}/4</span>
                    </button>
                  </div>
                )}

              {/* AI Smart Reply Draft OR Manual Direct Composer */}
              {lead.extractedEmail && lead.emailStatus !== "UNSUBSCRIBED" && (
                <div
                  className={`space-y-3 rounded-2xl border p-4 ${
                    hasAiDraft
                      ? "border-violet-400/40 bg-violet-500/[0.08]"
                      : "border-white/15 bg-[#14141B]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4
                      className={`flex items-center gap-2 text-xs font-bold uppercase tracking-wider ${
                        hasAiDraft ? "text-violet-200" : "text-zinc-200"
                      }`}
                    >
                      {hasAiDraft ? (
                        <Sparkles className="h-4 w-4 text-[#FB923C]" />
                      ) : (
                        <Mail className="h-4 w-4 text-sky-400" />
                      )}
                      <span>
                        {hasAiDraft
                          ? "AI Reply Draft Ready (Detected via Inbox)"
                          : `Compose Manual Email / Reply to ${lead.extractedEmail}`}
                      </span>
                    </h4>
                    {hasAiDraft && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Follow-ups Auto-Stopped
                      </span>
                    )}
                  </div>

                  {/* 1-Click Objection Reply Playbook */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0B0B0F] p-2.5">
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      1-Click Objection Reply Playbook (Fills Draft Instantly)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {buildObjectionPlaybook({
                        businessName: lead.businessName,
                        contactName: lead.contactName,
                        city: lead.city,
                        demoUrl: lead.demoUrl,
                        compareUrl:
                          typeof window !== "undefined"
                            ? `${window.location.origin}/compare/${encodeURIComponent(lead.slug)}`
                            : `/compare/${encodeURIComponent(lead.slug)}`,
                        pitchUrl:
                          typeof window !== "undefined"
                            ? `${window.location.origin}/pitch/${encodeURIComponent(lead.slug)}`
                            : `/pitch/${encodeURIComponent(lead.slug)}`,
                        proposalUrl:
                          typeof window !== "undefined"
                            ? `${window.location.origin}/proposal/${encodeURIComponent(lead.slug)}`
                            : `/proposal/${encodeURIComponent(lead.slug)}`,
                        bookingLink: calendarBookingLink,
                        agencyName,
                        offerType: lead.offerType,
                        targetCountry: lead.targetCountry,
                      }).map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            if (!draftSubject.trim()) setDraftSubject(tpl.subject);
                            setDraftBody(tpl.body);
                          }}
                          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:border-orange-400/45 hover:bg-orange-500/15 hover:text-white"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={draftSubject}
                    onChange={(e) => setDraftSubject(e.target.value)}
                    placeholder="Email subject..."
                    className="h-9 w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] px-3 font-mono text-xs text-white focus:border-violet-400 focus:outline-none"
                  />
                  <textarea
                    rows={hasAiDraft ? 5 : 4}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    placeholder="Write a personal reply, answer pricing questions, or share your demo/proposal link..."
                    className="w-full rounded-xl border border-white/[0.1] bg-[#0B0B0F] p-3 text-xs leading-relaxed text-zinc-100 placeholder-zinc-500 focus:border-violet-400 focus:outline-none"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                        <input
                          type="checkbox"
                          checked={markBooked}
                          onChange={(e) => setMarkBooked(e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-[#10B981]"
                        />
                        <span>Mark as Meeting Booked</span>
                      </label>
                      <button
                        type="button"
                        disabled={Boolean(busyLabel)}
                        onClick={async () => {
                          let url = `${window.location.origin}/proposal/${encodeURIComponent(lead.slug)}`;
                          if (!lead.proposal) {
                            const res = await onGenerateProposal(lead.id, false);
                            if (res?.proposalUrl) url = res.proposalUrl;
                          }
                          setDraftBody((prev) =>
                            prev.includes(url)
                              ? prev
                              : `${prev ? `${prev.trimEnd()}\n\n` : ""}You can also view tailored pricing & launch options here: ${url}`
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet-400/35 bg-violet-500/15 px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25"
                      >
                        <FileText className="h-3 w-3" />
                        <span>Insert Proposal Link</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={sendingDraft || !draftSubject.trim() || !draftBody.trim()}
                      onClick={async () => {
                        setSendingDraft(true);
                        try {
                          await onSendDraftReply(
                            lead.id,
                            draftSubject.trim(),
                            draftBody.trim(),
                            markBooked
                          );
                          setDraftBody("");
                        } finally {
                          setSendingDraft(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#10B981] px-4 py-2 text-xs font-bold text-[#0B0B0F] hover:brightness-110 disabled:opacity-50"
                    >
                      {sendingDraft ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>{hasAiDraft ? "Approve & Send Reply" : "Send Email in Thread"}</span>
                    </button>
                  </div>
                </div>
              )}

              {lead.emails.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/15 bg-[#14141B] p-10 text-center">
                  <Mail className="mx-auto mb-2.5 h-6 w-6 text-[#F97316]" />
                  <h3 className="text-sm font-bold text-white">No Live Emails Sent Yet</h3>
                  <p className="mt-1 text-xs text-zinc-400">
                    Publish the live demo, verify the prospect&apos;s email, and click Send Outreach
                    to preview and deliver a personalized email.
                  </p>
                  {lead.demoUrl && lead.extractedEmail && (
                    <button
                      type="button"
                      onClick={() => onSendOutreach(lead.id)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#F97316] px-4 py-2 text-xs font-bold text-white"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Preview &amp; Send Outreach</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {lead.emails.map((msg) => {
                    const isInbound = msg.direction === "INBOUND";
                    const isAiReply = msg.messageType === "AI_AGENT_REPLY";
                    const isManual = msg.messageType === "MANUAL_EMAIL";
                    const isFollowUp = msg.messageType === "FOLLOW_UP";

                    return (
                      <div
                        key={msg.id}
                        className={`rounded-2xl border p-4 ${
                          isInbound
                            ? "border-violet-400/30 bg-violet-500/[0.08]"
                            : isAiReply || isManual
                              ? "border-[#10B981]/30 bg-[#10B981]/[0.06]"
                              : "border-white/[0.08] bg-[#14141B]"
                        }`}
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`flex h-6 w-6 items-center justify-center rounded-lg ${
                                isInbound
                                  ? "bg-violet-500/20 text-violet-300"
                                  : isAiReply || isManual
                                    ? "bg-[#10B981]/20 text-[#34D399]"
                                    : "bg-[#F97316]/20 text-[#FB923C]"
                              }`}
                            >
                              {isInbound || isManual ? (
                                <User className="h-3.5 w-3.5" />
                              ) : (
                                <Bot className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <span className="text-xs font-bold text-white">
                              {isInbound
                                ? `${lead.businessName} (Inbound Client Email)`
                                : isManual
                                  ? "Manual Agency Email"
                                  : isAiReply
                                    ? "Agency / AI Reply"
                                    : isFollowUp
                                      ? "Threaded Sequence Follow-Up"
                                      : "Initial Cold Outreach"}
                            </span>
                            {msg.aiIntent && (
                              <span className="rounded-md bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                                {msg.aiIntent}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-500">
                            <span className="uppercase">{msg.provider}</span>
                            <span>·</span>
                            <span>{new Date(msg.createdAt).toLocaleString()}</span>
                          </div>
                        </div>

                        <p className="mb-2 font-mono text-[11px] text-zinc-400">
                          <span className="text-zinc-500">Subject:</span> {msg.subject}
                        </p>
                        <div className="whitespace-pre-wrap text-xs leading-relaxed text-zinc-200">
                          {msg.body}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Live Inbound Webhook Info */}
              <div className="rounded-2xl border border-[#10B981]/25 bg-[#14141B] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#34D399]">
                    <Webhook className="h-4 w-4" />
                    Inbound Reply Webhook &amp; IMAP Sync
                  </h4>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#10B981]" />
                    Active
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
                  Replies are synced via IMAP or forwarded from Resend / Mailgun / Postmark to this
                  webhook. Booking link:{" "}
                  <span className="font-mono text-zinc-300">
                    {calendarBookingLink || "set in /settings"}
                  </span>
                  .
                </p>
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-[#0B0B0F] px-3 py-2 font-mono text-[11px] text-[#FB923C]">
                  <span className="truncate">POST {webhookUrl}</span>
                  <button
                    type="button"
                    onClick={handleCopyWebhook}
                    className="inline-flex shrink-0 items-center gap-1 text-zinc-400 hover:text-white"
                  >
                    {copiedWebhook ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#10B981]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
