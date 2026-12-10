"use client";

import { useState, useEffect } from "react";
import { X, Send, Loader2, ShieldCheck, Mail, RefreshCw } from "lucide-react";
import { readApiJson } from "@/lib/safe-fetch";
import type { LeadDTO } from "@/lib/types";

interface EmailPreviewModalProps {
  lead: LeadDTO | null;
  onClose: () => void;
  onConfirmSend: (
    leadId: string,
    overrides: { subjectOverride: string; bodyOverride: string }
  ) => Promise<void>;
}

export function EmailPreviewModal({ lead, onClose, onConfirmSend }: EmailPreviewModalProps) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [metaInfo, setMetaInfo] = useState<{
    to: string;
    plainTextColdMode: boolean;
    outreachStyle: string;
    emailAngle: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDraft = async (targetLead: LeadDTO) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/outreach/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: targetLead.id }),
      });
      const data = (await readApiJson(res)) as {
        to?: string;
        subject?: string;
        body?: string;
        plainTextColdMode?: boolean;
        outreachStyle?: string;
        emailAngle?: string;
        error?: string;
      };
      if (!res.ok || !data.subject || !data.body) {
        throw new Error(data.error || "Could not generate email draft");
      }
      setSubject(data.subject);
      setBody(data.body);
      setMetaInfo({
        to: data.to || targetLead.extractedEmail || "",
        plainTextColdMode: data.plainTextColdMode !== false,
        outreachStyle: data.outreachStyle || "permission_first",
        emailAngle: data.emailAngle || "quick_question",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to draft email");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!lead) return;
    setSubject("");
    setBody("");
    setMetaInfo(null);
    void loadDraft(lead);
  }, [lead]);

  useEffect(() => {
    if (!lead) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSending) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lead, isSending, onClose]);

  if (!lead) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !body.trim() || isSending) return;
    setIsSending(true);
    setError(null);
    try {
      await onConfirmSend(lead.id, {
        subjectOverride: subject.trim(),
        bodyOverride: body.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send email");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSending) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#14141B] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
              <Mail className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-bold text-white">
                Review &amp; Edit Email Before Sending
              </h2>
              <p className="text-xs text-zinc-400">
                To: <span className="font-mono text-zinc-200">{metaInfo?.to || lead.extractedEmail}</span> ·{" "}
                {lead.businessName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {metaInfo && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            {metaInfo.plainTextColdMode && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-0.5 font-semibold text-[#34D399]">
                <ShieldCheck className="h-3 w-3" />
                <span>Pure Plain-Text Primary Inbox (0 Pixels · 0 HTML)</span>
              </span>
            )}
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 font-mono text-zinc-300">
              Angle: {metaInfo.emailAngle.replace(/_/g, " ")}
            </span>
          </div>
        )}

        {isLoading ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-xs text-zinc-400">
            <Loader2 className="h-6 w-6 animate-spin text-[#F97316]" />
            <span>Drafting personalized Email #1 for {lead.businessName}...</span>
          </div>
        ) : (
          <form onSubmit={handleSend} className="mt-4 space-y-3.5">
            {error && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">Subject Line</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="h-10 w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3 text-xs font-medium text-white focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-300">Email Body</label>
                <span className="font-mono text-[10px] text-zinc-500">
                  {body.trim() ? body.trim().split(/\s+/).length : 0} words
                </span>
              </div>
              <textarea
                rows={9}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-3 font-sans text-xs leading-relaxed text-zinc-100 focus:border-[#F97316] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={isLoading || isSending}
                onClick={() => void loadDraft(lead)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/[0.08] hover:text-white disabled:opacity-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Regenerate Draft</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSending}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSending || !subject.trim() || !body.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-500 disabled:opacity-50"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Sending Live...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-3.5 w-3.5" />
                      <span>Approve &amp; Send Now</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
