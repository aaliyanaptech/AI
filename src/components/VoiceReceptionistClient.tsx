"use client";

import { GoogleGenAI } from "@google/genai";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { readApiJson } from "@/lib/safe-fetch";

interface VoiceReceptionistProps {
  slug: string;
  businessName: string;
  category: string;
  city: string;
  phone: string | null;
  agencyName: string;
  bookingLink: string;
  demoUrl: string;
}

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
}

function pcm16ToBase64(float32: Float32Array): string {
  const buf = new ArrayBuffer(float32.length * 2);
  const view = new DataView(buf);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToPcmFloat32(b64: string): Float32Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(bytes.byteLength / 2);
  for (let i = 0; i < samples.length; i++) {
    samples[i] = view.getInt16(i * 2, true) / 32768;
  }
  return samples;
}

export default function VoiceReceptionistClient({
  slug,
  businessName,
  category,
  city,
  phone,
  agencyName,
  bookingLink,
  demoUrl,
}: VoiceReceptionistProps) {
  const [liveState, setLiveState] = useState<"idle" | "connecting" | "live" | "hybrid">("idle");
  const [statusNote, setStatusNote] = useState(
    `Tap "Start Live Voice Call" to talk directly with ${businessName}'s AI Receptionist.`
  );
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [isListeningBrowser, setIsListeningBrowser] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Thanks for calling ${businessName} in ${city}! I'm your 24/7 AI Receptionist. Ask me about ${category.toLowerCase()} quotes, hours, or booking an appointment.`,
    },
  ]);
  const [draft, setDraft] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [claimOpen, setClaimOpen] = useState(false);
  const [claimName, setClaimName] = useState("");
  const [claimContact, setClaimContact] = useState("");
  const [claimDone, setClaimDone] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  const liveSessionRef = useRef<{
    close?: () => void;
    sendRealtimeInput?: (p: unknown) => void;
    sendClientContent?: (p: unknown) => void;
  } | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const playbackGainRef = useRef<GainNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextPlayTimeRef = useRef<number>(0);
  const voiceMutedRef = useRef<boolean>(false);
  const liveStateRef = useRef<"idle" | "connecting" | "live" | "hybrid">("idle");
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    liveStateRef.current = liveState;
  }, [liveState]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, sendingChat]);

  const flushLivePlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already ended
      }
    });
    activeSourcesRef.current.clear();
    if (playbackCtxRef.current) {
      nextPlayTimeRef.current = playbackCtxRef.current.currentTime;
    }
  }, []);

  const cancelBrowserSpeech = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }, []);

  const toggleVoiceMute = useCallback(() => {
    setVoiceMuted((prev) => {
      const next = !prev;
      voiceMutedRef.current = next;
      if (playbackGainRef.current) {
        playbackGainRef.current.gain.value = next ? 0 : 1;
      }
      if (next) {
        cancelBrowserSpeech();
        flushLivePlayback();
      }
      return next;
    });
  }, [cancelBrowserSpeech, flushLivePlayback]);

  const stopLiveCall = useCallback(() => {
    cancelBrowserSpeech();
    flushLivePlayback();
    try {
      liveSessionRef.current?.close?.();
    } catch {
      // ignore
    }
    liveSessionRef.current = null;
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (playbackCtxRef.current) {
      playbackCtxRef.current.close().catch(() => {});
      playbackCtxRef.current = null;
    }
    playbackGainRef.current = null;
    setLiveState("idle");
    setStatusNote("Call ended. Tap Start Live Voice Call anytime or chat below.");
  }, [cancelBrowserSpeech, flushLivePlayback]);

  useEffect(() => {
    return () => stopLiveCall();
  }, [stopLiveCall]);

  const speakBrowser = useCallback(
    (text: string) => {
      // Never play browser speechSynthesis while Gemini 3.8 Live call is active (prevents double-voice echo loop!)
      if (
        voiceMutedRef.current ||
        liveStateRef.current === "live" ||
        liveStateRef.current === "connecting" ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.03;
        utter.pitch = 1.0;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore browser speech errors
      }
    },
    []
  );

  const startLiveVoiceCall = async () => {
    cancelBrowserSpeech();
    if (liveState === "live" || liveState === "connecting") {
      stopLiveCall();
      return;
    }
    setLiveState("connecting");
    setStatusNote("Connecting secure voice session...");

    try {
      const res = await fetch("/api/demo-voice-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug }),
      });
      const data = await readApiJson<{
        mode?: "gemini_live" | "hybrid_chat";
        token?: string;
        model?: string;
        reason?: string;
        error?: string;
      }>(res);

      if (!res.ok) {
        throw new Error(data.error || "Could not start voice call");
      }

      if (data.mode === "gemini_live" && data.token) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          });
          micStreamRef.current = stream;

          const ai = new GoogleGenAI({
            apiKey: data.token,
            httpOptions: { apiVersion: "v1alpha" },
          });

          const playCtx = new AudioContext({ sampleRate: 24000 });
          const gainNode = playCtx.createGain();
          gainNode.gain.value = voiceMutedRef.current ? 0 : 1;
          gainNode.connect(playCtx.destination);
          playbackCtxRef.current = playCtx;
          playbackGainRef.current = gainNode;
          nextPlayTimeRef.current = playCtx.currentTime;

          const liveApi = (
            ai as unknown as {
              live?: {
                connect: (opts: Record<string, unknown>) => Promise<{
                  close?: () => void;
                  sendRealtimeInput?: (p: unknown) => void;
                  sendClientContent?: (p: unknown) => void;
                }>;
              };
            }
          ).live;

          if (!liveApi?.connect) {
            throw new Error("Live WebSocket client unavailable");
          }

          const session = await liveApi.connect({
            model: data.model || "gemini-3.8-live",
            config: { responseModalities: ["AUDIO"] },
            callbacks: {
              onopen: () => {
                cancelBrowserSpeech();
                setLiveState("live");
                setStatusNote(`Live with ${businessName} AI Receptionist (Gemini 3.8 Live) — speak naturally!`);
              },
              onmessage: (msg: {
                serverContent?: {
                  modelTurn?: {
                    parts?: Array<{ inlineData?: { data?: string; mimeType?: string }; text?: string }>;
                  };
                  interrupted?: boolean;
                };
              }) => {
                if (msg.serverContent?.interrupted) {
                  flushLivePlayback();
                  return;
                }
                const parts = msg.serverContent?.modelTurn?.parts ?? [];
                for (const part of parts) {
                  if (part.inlineData?.data && !voiceMutedRef.current) {
                    const samples = base64ToPcmFloat32(part.inlineData.data);
                    const audioBuf = playCtx.createBuffer(1, samples.length, 24000);
                    audioBuf.getChannelData(0).set(samples);
                    const src = playCtx.createBufferSource();
                    src.buffer = audioBuf;
                    src.connect(gainNode);
                    activeSourcesRef.current.add(src);
                    src.onended = () => {
                      activeSourcesRef.current.delete(src);
                    };
                    const startAt = Math.max(playCtx.currentTime, nextPlayTimeRef.current);
                    src.start(startAt);
                    nextPlayTimeRef.current = startAt + audioBuf.duration;
                  }
                }
              },
              onerror: () => {
                stopLiveCall();
                setLiveState("hybrid");
                setStatusNote("Switched to Hybrid Voice & Chat mode — tap the mic or type below.");
              },
              onclose: () => {
                setLiveState((prev) => (prev === "live" ? "idle" : prev));
              },
            },
          });

          liveSessionRef.current = session;

          // Capture 16kHz PCM audio frames from mic and stream to Gemini Live
          // Route through a zero-gain node so raw mic audio never plays back into speakers!
          const captureCtx = new AudioContext({ sampleRate: 16000 });
          audioCtxRef.current = captureCtx;
          const source = captureCtx.createMediaStreamSource(stream);
          const processor = captureCtx.createScriptProcessor(4096, 1, 1);
          const silentGain = captureCtx.createGain();
          silentGain.gain.value = 0;
          processor.onaudioprocess = (ev) => {
            if (!liveSessionRef.current?.sendRealtimeInput) return;
            const pcm = ev.inputBuffer.getChannelData(0);
            const b64 = pcm16ToBase64(pcm);
            liveSessionRef.current.sendRealtimeInput({
              audio: { data: b64, mimeType: "audio/pcm;rate=16000" },
            });
          };
          source.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(captureCtx.destination);
          return;
        } catch (liveErr) {
          stopLiveCall();
          setLiveState("hybrid");
          setStatusNote(
            liveErr instanceof Error && liveErr.name === "NotAllowedError"
              ? "Microphone permission was denied — you can still test the AI Receptionist via instant chat below."
              : "Active in Hybrid Voice & Chat mode — tap Speak or type any customer question below."
          );
          return;
        }
      }

      setLiveState("hybrid");
      setStatusNote(data.reason || "Hybrid Voice & Chat ready — tap Speak or ask any question below!");
      speakBrowser(messages[0]?.text || `Thanks for calling ${businessName}! How can I help you today?`);
    } catch (err) {
      setLiveState("hybrid");
      setStatusNote(err instanceof Error ? err.message : "Hybrid Voice & Chat ready below.");
    }
  };

  const sendMessage = async (textToSend?: string) => {
    const clean = (textToSend ?? draft).trim();
    if (!clean || sendingChat) return;

    const userMsg: ChatMsg = { id: `u_${Date.now()}`, role: "user", text: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setDraft("");

    // If a Gemini 3.8 Live voice call is active, route typed/quick prompts directly into the live voice session
    // (and NEVER trigger browser speechSynthesis) so only ONE natural voice speaks!
    if (liveStateRef.current === "live" && liveSessionRef.current?.sendClientContent) {
      cancelBrowserSpeech();
      try {
        liveSessionRef.current.sendClientContent({
          turns: [{ role: "user", parts: [{ text: clean }] }],
          turnComplete: true,
        });
        setStatusNote("Sent to live Gemini 3.8 voice receptionist — listen for response!");
        return;
      } catch {
        // Fall through to text reply without browser TTS
      }
    }

    setSendingChat(true);

    try {
      const res = await fetch("/api/demo-voice-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await readApiJson<{ reply?: string; error?: string }>(res);
      const replyText =
        data.reply ||
        `Thanks for contacting ${businessName}! Could I get your name and best phone number to book your estimate?`;
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: "assistant", text: replyText },
      ]);
      // Only speak via browser TTS when NOT in a live Gemini voice call
      if (liveStateRef.current !== "live") {
        speakBrowser(replyText);
      }
    } catch {
      const fallback = `Happy to help at ${businessName}! Leave your name and phone number and our team will call you right back.`;
      setMessages((prev) => [...prev, { id: `a_${Date.now()}`, role: "assistant", text: fallback }]);
    } finally {
      setSendingChat(false);
    }
  };

  const startBrowserVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setStatusNote("Browser voice input not supported here — type your question below.");
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.interimResults = false;
    setIsListeningBrowser(true);
    rec.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim();
      setIsListeningBrowser(false);
      if (spoken) {
        void sendMessage(spoken);
      }
    };
    rec.onerror = () => setIsListeningBrowser(false);
    rec.onend = () => setIsListeningBrowser(false);
    rec.start();
  };

  const submitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimName.trim() || !claimContact.trim()) return;
    setClaiming(true);
    setClaimError(null);
    try {
      const res = await fetch("/api/demo-claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          contactName: claimName.trim(),
          phone: claimContact.trim(),
          note: `Requested 24/7 AI Voice Receptionist for ${businessName}`,
          source: "voice_receptionist_demo",
        }),
      });
      const data = await readApiJson<{ success?: boolean; error?: string }>(res);
      if (!res.ok || !data.success) {
        throw new Error(data.error || `Could not submit request (HTTP ${res.status})`);
      }
      setClaimDone(true);
    } catch (err) {
      setClaimError(err instanceof Error ? err.message : "Could not submit request. Please try again.");
    } finally {
      setClaiming(false);
    }
  };

  const quickPrompts = [
    `How much does ${category.toLowerCase()} service usually cost?`,
    "Do you have any openings this week?",
    "Can I get a free estimate tomorrow?",
  ];

  return (
    <div className="min-h-screen bg-[#0B0B0F] text-zinc-100">
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
        {/* Top Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={demoUrl}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Live Demo
            </Link>
            <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-[11px] font-semibold text-violet-300">
              24/7 AI Voice Receptionist Demo
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceMute}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/[0.08]"
            >
              {voiceMuted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
              {voiceMuted ? "Muted" : "Voice Audio ON"}
            </button>
            <button
              type="button"
              onClick={() => setClaimOpen(true)}
              className="rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-lg shadow-orange-500/20 hover:brightness-110"
            >
              Install on {businessName}
            </button>
          </div>
        </div>

        {/* Hero Call Card */}
        <div className="mb-6 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#14141D] via-[#12121A] to-[#171224] p-6 shadow-2xl sm:p-8">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
                <Sparkles className="h-3.5 w-3.5" />
                Live Interactive Concept by {agencyName}
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {businessName} — 24/7 AI Voice Receptionist
              </h1>
              <p className="mt-2 text-sm text-zinc-400">
                Answers missed calls &amp; website visitors in under 1 second, quotes {category.toLowerCase()} jobs in {city}, and books appointments directly into your calendar.{phone ? ` Configured for ${phone}.` : ""}
              </p>
              <p className="mt-3 text-xs font-medium text-violet-300/90">{statusNote}</p>
            </div>

            <div className="flex shrink-0 flex-col items-center gap-2.5">
              <button
                type="button"
                onClick={startLiveVoiceCall}
                disabled={liveState === "connecting"}
                className={`group relative flex h-20 w-20 items-center justify-center rounded-full text-white shadow-2xl transition-all ${
                  liveState === "live"
                    ? "bg-rose-500 shadow-rose-500/40 ring-8 ring-rose-500/20"
                    : "bg-gradient-to-br from-violet-500 to-indigo-600 shadow-violet-500/35 hover:scale-105"
                }`}
              >
                {liveState === "connecting" ? (
                  <Loader2 className="h-8 w-8 animate-spin" />
                ) : liveState === "live" ? (
                  <MicOff className="h-8 w-8" />
                ) : (
                  <PhoneCall className="h-8 w-8" />
                )}
              </button>
              <span className="text-xs font-semibold text-zinc-300">
                {liveState === "live"
                  ? "End Live Call"
                  : liveState === "connecting"
                    ? "Connecting..."
                    : "Start Live Voice Call"}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Conversation Simulator */}
        <div className="rounded-3xl border border-white/10 bg-[#121219] p-4 shadow-xl sm:p-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-white">Test Caller Questions Live</h2>
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-zinc-300 hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-white"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4 max-h-[340px] space-y-3 overflow-y-auto rounded-2xl border border-white/[0.06] bg-[#0B0B0F] p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-violet-600 text-white"
                      : "border border-white/10 bg-white/[0.05] text-zinc-100"
                  }`}
                >
                  <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider opacity-60">
                    {m.role === "user" ? "Customer Caller" : `${businessName} AI`}
                  </div>
                  {m.text}
                </div>
              </div>
            ))}
            {sendingChat && (
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
                AI Receptionist is responding...
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={startBrowserVoiceInput}
              title="Speak your question"
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
                isListeningBrowser
                  ? "border-rose-500/50 bg-rose-500/20 text-rose-300"
                  : "border-white/10 bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1] hover:text-white"
              }`}
            >
              <Mic className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Ask ${businessName}'s AI Receptionist anything...`}
              className="h-11 flex-1 rounded-xl border border-white/10 bg-[#0B0B0F] px-4 text-sm text-white placeholder:text-zinc-500 focus:border-violet-500/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || sendingChat}
              className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white hover:bg-violet-500 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Send
            </button>
          </form>
        </div>

        {/* Footer CTA */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.06] px-5 py-4">
          <div>
            <p className="text-sm font-bold text-white">
              Never miss another {category.toLowerCase()} lead in {city}.
            </p>
            <p className="text-xs text-zinc-400">
              {agencyName} can connect this AI Voice Receptionist to your phone number &amp; website in 48 hours.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setClaimOpen(true)}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
            >
              Claim This AI Receptionist
            </button>
            {bookingLink && (
              <a
                href={bookingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl border border-emerald-500/40 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/10"
              >
                Book 10-Min Demo Call
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Claim Modal */}
      {claimOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setClaimOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-[#14141D] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {claimDone ? (
              <div className="py-4 text-center">
                <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-400" />
                <h3 className="text-lg font-bold text-white">Request Received!</h3>
                <p className="mt-1 text-xs text-zinc-400">
                  {agencyName} will reach out shortly to connect this AI Receptionist for {businessName}.
                </p>
                <button
                  type="button"
                  onClick={() => setClaimOpen(false)}
                  className="mt-4 rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={submitClaim} className="space-y-3">
                <h3 className="text-lg font-bold text-white">
                  Activate AI Receptionist for {businessName}
                </h3>
                <p className="text-xs text-zinc-400">
                  Enter your name and phone or email — {agencyName} will tailor the voice, hours, and booking link for your team.
                </p>
                <input
                  type="text"
                  required
                  value={claimName}
                  onChange={(e) => setClaimName(e.target.value)}
                  placeholder="Your Name"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  value={claimContact}
                  onChange={(e) => setClaimContact(e.target.value)}
                  placeholder="Best Phone or Email"
                  className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] px-3.5 py-2.5 text-sm text-white"
                />
                {claimError && (
                  <p className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {claimError}
                  </p>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setClaimOpen(false)}
                    className="rounded-xl border border-white/10 px-4 py-2 text-xs text-zinc-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={claiming}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {claiming ? "Sending..." : "Request Setup"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
}
