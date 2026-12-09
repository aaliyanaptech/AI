"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, LayoutDashboard, Mail, Settings, Radio, AlertTriangle } from "lucide-react";
import type { IntegrationStatusSummary } from "@/lib/types";

interface NavbarProps {
  integrations?: IntegrationStatusSummary | null;
  agencyName?: string;
  realtimeConnected?: boolean;
}

export function Navbar({ integrations, agencyName, realtimeConnected = false }: NavbarProps) {
  const pathname = usePathname();

  const configuredCount = integrations
    ? [
        true,
        integrations.aiModel !== "unconfigured",
        integrations.deployment !== "unconfigured",
        integrations.emailSender !== "unconfigured",
      ].filter(Boolean).length
    : 0;

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#0B0B0F]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link href="/" className="group flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F97316] to-orange-600 text-white shadow-amber-glow transition group-hover:scale-105 sm:h-9 sm:w-9">
            <Flame className="h-4 w-4 sm:h-5 sm:w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold tracking-tight text-white sm:text-base">
                LeadForge <span className="text-[#F97316]">AI</span>
              </span>
              <span className="hidden rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#34D399] sm:inline-block">
                LIVE REAL-TIME
              </span>
            </div>
            <p className="hidden text-[11px] text-zinc-500 sm:block">
              {agencyName ? `${agencyName} · Autonomous Acquisition` : "Autonomous Web Agency OS"}
            </p>
          </div>
        </Link>

        {/* Nav Links */}
        <nav className="flex shrink-0 items-center gap-0.5 rounded-xl border border-white/[0.06] bg-[#14141B] p-1 sm:gap-1">
          <Link
            href="/"
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:gap-2 sm:px-3.5 sm:text-sm ${
              pathname === "/"
                ? "bg-[#F97316] text-white shadow-sm"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
            }`}
          >
            <LayoutDashboard className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>Pipeline</span>
          </Link>
          <Link
            href="/mail"
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:gap-2 sm:px-3.5 sm:text-sm ${
              pathname === "/mail"
                ? "bg-[#F97316] text-white shadow-sm"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
            }`}
          >
            <Mail className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden xs:inline sm:inline">Mailboxes</span>
            <span className="xs:hidden sm:hidden">Mail</span>
          </Link>
          <Link
            href="/settings"
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:gap-2 sm:px-3.5 sm:text-sm ${
              pathname === "/settings"
                ? "bg-[#F97316] text-white shadow-sm"
                : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
            }`}
          >
            <Settings className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Settings</span>
          </Link>
        </nav>

        {/* Real-Time Stream + API Readiness */}
        <div className="hidden items-center gap-2 lg:flex">
          <div
            className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#14141B] px-3 py-1.5 text-xs"
            title="Server-Sent Events live pipeline stream"
          >
            <span className="relative flex h-2 w-2">
              {realtimeConnected && (
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#10B981] opacity-75" />
              )}
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  realtimeConnected ? "bg-[#10B981]" : "bg-amber-400"
                }`}
              />
            </span>
            <span
              className={`font-medium ${
                realtimeConnected ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {realtimeConnected ? "Real-Time Sync" : "Connecting..."}
            </span>
            <Radio
              className={`h-3.5 w-3.5 ${realtimeConnected ? "text-[#10B981]" : "text-amber-400"}`}
            />
          </div>

          {integrations && (
            <Link
              href="/settings"
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                configuredCount === 4
                  ? "border-[#10B981]/30 bg-[#10B981]/10 text-[#34D399]"
                  : "border-[#F97316]/35 bg-[#F97316]/10 text-[#FB923C] hover:bg-[#F97316]/20"
              }`}
            >
              {configuredCount < 4 && <AlertTriangle className="h-3.5 w-3.5" />}
              <span className="font-mono">{configuredCount}/4 APIs Ready</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
