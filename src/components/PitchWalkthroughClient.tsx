"use client";

import {
  ArrowUpRight,
  Columns2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface PitchWalkthroughProps {
  slug: string;
  businessName: string;
  category: string;
  city: string;
  agencyName: string;
  bookingLink: string;
  demoUrl: string;
  hasGeneratedHtml: boolean;
  hasPitchAudio: boolean;
  pitchScript: string;
  painPoints: string[];
}

const CHAPTERS = [
  { label: "1. Live Gap Identified", desc: "Where local mobile visitors are dropping off today" },
  { label: "2. Custom Branded Redesign", desc: "Tailored specifically to your business & city" },
  { label: "3. Instant Lead Capture", desc: "Built-in estimate flow + 24/7 AI Voice Receptionist" },
  { label: "4. 48-Hour Launch Ready", desc: "Claim & launch on your domain with zero downtime" },
];

export default function PitchWalkthroughClient({
  slug,
  businessName,
  category,
  city,
  agencyName,
  bookingLink,
  demoUrl,
  hasGeneratedHtml,
  hasPitchAudio,
  pitchScript,
  painPoints,
}: PitchWalkthroughProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const togglePlay = () => {
    if (hasPitchAudio && audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        setPlaying(false);
      } else {
        audioRef.current.play().catch(() => {});
        setPlaying(true);
      }
      return;
    }

    // Browser speech fallback when Gemini TTS wasn't synthesized
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      if (playing) {
        window.speechSynthesis.cancel();
        setPlaying(false);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(pitchScript);
      utter.rate = 1.02;
      const startTime = Date.now();
      const estDurationMs = Math.max(12_000, (pitchScript.split(/\s+/).length / 2.6) * 1000);
      const timer = window.setInterval(() => {
        const pct = Math.min(100, ((Date.now() - startTime) / estDurationMs) * 100);
        setProgress(pct);
        setActiveChapter(Math.min(3, Math.floor((pct / 100) * 4)));
      }, 250);
      utter.onend = () => {
        window.clearInterval(timer);
        setProgress(100);
        setPlaying(false);
      };
      utter.onerror = () => {
        window.clearInterval(timer);
        setPlaying(false);
      };
      setPlaying(true);
      window.speechSynthesis.speak(utter);
    }
  };

  const restart = () => {
    if (hasPitchAudio && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      setPlaying(true);
    } else {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setProgress(0);
      setActiveChapter(0);
      setPlaying(false);
      setTimeout(() => togglePlay(), 80);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-zinc-100">
      {hasPitchAudio && (
        <audio
          ref={audioRef}
          src={`/api/pitch-audio/${encodeURIComponent(slug)}`}
          preload="metadata"
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.duration && Number.isFinite(el.duration)) {
              const pct = (el.currentTime / el.duration) * 100;
              setProgress(pct);
              setActiveChapter(Math.min(3, Math.floor((pct / 100) * 4)));
            }
          }}
          onEnded={() => {
            setPlaying(false);
            setProgress(100);
          }}
        />
      )}

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-[11px] font-semibold text-orange-300">
              <Sparkles className="h-3.5 w-3.5" />
              25-Second Personal Walkthrough · Crafted by {agencyName}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Quick Custom Preview for {businessName}
            </h1>
            <p className="mt-1 text-xs text-zinc-400">
              {category} · {city}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/compare/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:bg-white/[0.1]"
            >
              <Columns2 className="h-3.5 w-3.5 text-sky-400" />
              Before vs After
            </Link>
            <Link
              href={`/voice/${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
            >
              <Mic className="h-3.5 w-3.5" />
              Try AI Receptionist
            </Link>
            <a
              href={demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-orange-500/25 hover:brightness-110"
            >
              Open Fullscreen Demo
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* Main 2-Column Stage */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Voice Walkthrough Player + Script + Chapters */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-3xl border border-white/10 bg-[#13131C] p-5 shadow-xl">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400">
                    <Volume2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">Voice Walkthrough</div>
                    <div className="text-[11px] text-zinc-400">
                      {hasPitchAudio ? "Studio AI Voiceover · ~25 sec" : "Interactive Voiceover · ~25 sec"}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={restart}
                    title="Restart"
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-2.5 text-zinc-300 hover:bg-white/[0.1]"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-orange-500/25 hover:bg-orange-400"
                  >
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {playing ? "Pause" : "Play Walkthrough"}
                  </button>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>

              {/* Transcript / Captions */}
              <div className="rounded-2xl border border-white/[0.07] bg-[#0B0B0F] p-4 text-sm leading-relaxed text-zinc-200">
                &ldquo;{pitchScript}&rdquo;
              </div>

              {/* Highlight Chapters */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                {CHAPTERS.map((ch, idx) => (
                  <div
                    key={ch.label}
                    className={`rounded-xl border p-2.5 transition ${
                      activeChapter === idx
                        ? "border-orange-500/40 bg-orange-500/10 text-white"
                        : "border-white/[0.06] bg-white/[0.02] text-zinc-400"
                    }`}
                  >
                    <div className="text-[11px] font-bold">{ch.label}</div>
                    <div className="mt-0.5 text-[10px] opacity-80">{ch.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            {painPoints.length > 0 && (
              <div className="rounded-2xl border border-white/10 bg-[#13131C] p-4">
                <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Key Opportunities We Fixed
                </h2>
                <ul className="space-y-1.5 text-xs text-zinc-300">
                  {painPoints.slice(0, 4).map((p, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <Link
                href={`/proposal/${encodeURIComponent(slug)}`}
                className="flex-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-center text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
              >
                View Custom Scope &amp; Packages
              </Link>
              {bookingLink && (
                <a
                  href={bookingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 rounded-xl bg-emerald-500 px-4 py-3 text-center text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                >
                  Book 10-Min Call
                </a>
              )}
            </div>
          </div>

          {/* Right: Live Interactive Preview Frame */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#13131C] shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 bg-[#181824] px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                </div>
                <span className="truncate text-[11px] font-medium text-zinc-400">
                  Live Interactive Preview — {businessName}
                </span>
                <a
                  href={demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] font-semibold text-orange-400 hover:text-orange-300"
                >
                  Expand ↗
                </a>
              </div>
              {hasGeneratedHtml ? (
                <iframe
                  src={`/demo/${encodeURIComponent(slug)}`}
                  title={`${businessName} Interactive Demo`}
                  className="h-[600px] w-full bg-white"
                />
              ) : (
                <div className="flex h-[520px] flex-col items-center justify-center p-8 text-center">
                  <p className="text-sm font-semibold text-zinc-300">
                    Interactive demo preview is being prepared.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
