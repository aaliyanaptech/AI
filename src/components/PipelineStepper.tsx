"use client";

import {
  Search,
  Database,
  BrainCircuit,
  Code2,
  Rocket,
  Mail,
  Bot,
  Clock,
  Check,
  Loader2,
} from "lucide-react";
import { PIPELINE_STAGES, type LeadDTO } from "@/lib/types";

interface PipelineStepperProps {
  leads: LeadDTO[];
  activeRunningStage: number | null;
  selectedStageFilter: number | null;
  onSelectStage: (stage: number | null) => void;
}

const STAGE_ICONS = [Search, Database, BrainCircuit, Code2, Rocket, Mail, Bot, Clock];

export function PipelineStepper({
  leads,
  activeRunningStage,
  selectedStageFilter,
  onSelectStage,
}: PipelineStepperProps) {
  const maxReachedStage = leads.reduce((max, l) => Math.max(max, l.pipelineStage), 0);

  const stageCounts = PIPELINE_STAGES.map((def) => {
    switch (def.stage) {
      case 1:
        return leads.length;
      case 2:
        return leads.filter((l) => l.pipelineStage >= 2).length;
      case 3:
        return leads.filter((l) => Boolean(l.aiAudit)).length;
      case 4:
        return leads.filter((l) => Boolean(l.hasGeneratedHtml || l.generatedHtml)).length;
      case 5:
        return leads.filter((l) => Boolean(l.demoUrl)).length;
      case 6:
        return leads.filter((l) => l.emailStatus !== "NOT_SENT").length;
      case 7:
        return leads.filter(
          (l) =>
            l.emailStatus !== "BOUNCED" &&
            l.emailStatus !== "UNSUBSCRIBED" &&
            (l.replied || l.emailStatus === "REPLIED" || l.emailStatus === "MEETING_BOOKED")
        ).length;
      case 8:
        return leads.filter(
          (l) => l.emailStatus === "FOLLOW_UP_SENT" || l.emailStatus === "MEETING_BOOKED"
        ).length;
      default:
        return 0;
    }
  });

  const highestActive = Math.max(maxReachedStage, activeRunningStage ?? 0);
  const progressPercent = highestActive === 0 ? 0 : Math.min(100, ((highestActive - 1) / 7) * 100);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#14141B] p-4 shadow-card-subtle sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-2 w-2 rounded-full bg-[#F97316] shadow-amber-glow" />
          <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-zinc-300">
            8-Stage Autonomous Pipeline
          </h2>
          {activeRunningStage && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F97316]/30 bg-[#F97316]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#FB923C]">
              <Loader2 className="h-3 w-3 animate-spin" />
              Running Stage {activeRunningStage}: {PIPELINE_STAGES[activeRunningStage - 1]?.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          {selectedStageFilter !== null && (
            <button
              type="button"
              onClick={() => onSelectStage(null)}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-zinc-200 transition hover:bg-white/[0.08]"
            >
              Clear Stage Filter
            </button>
          )}
          <span className="font-mono text-[11px] text-zinc-500">
            {leads.length} total leads tracked
          </span>
        </div>
      </div>

      {/* Horizontal Stepper */}
      <div className="relative overflow-x-auto pb-1">
        <div className="relative min-w-[780px] px-2">
          {/* Connector track */}
          <div className="pointer-events-none absolute left-8 right-8 top-5 h-[2px] bg-white/[0.07]" />
          <div
            className="pointer-events-none absolute left-8 top-5 h-[2px] bg-gradient-to-r from-[#10B981] via-[#F97316] to-[#FB923C] transition-all duration-500"
            style={{ width: `calc((100% - 4rem) * ${progressPercent / 100})` }}
          />

          <div className="relative grid grid-cols-8 gap-2">
            {PIPELINE_STAGES.map((item, idx) => {
              const Icon = STAGE_ICONS[idx];
              const count = stageCounts[idx];
              const isRunning = activeRunningStage === item.stage;
              const isCompleted = count > 0 && !isRunning;
              const isSelected = selectedStageFilter === item.stage;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectStage(isSelected ? null : item.stage)}
                  title={`${item.stage}. ${item.label}: ${item.description}`}
                  className={`group flex flex-col items-center rounded-xl p-2 text-center transition ${
                    isSelected
                      ? "bg-[#F97316]/15 ring-1 ring-[#F97316]/50"
                      : "hover:bg-white/[0.03]"
                  }`}
                >
                  <div
                    className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-xl border transition-all ${
                      isRunning
                        ? "border-[#F97316] bg-[#F97316] text-white shadow-amber-glow scale-105"
                        : isCompleted
                          ? "border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399]"
                          : "border-white/[0.09] bg-[#0B0B0F] text-zinc-500 group-hover:border-white/20 group-hover:text-zinc-300"
                    }`}
                  >
                    {isRunning ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}

                    {isCompleted && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#10B981] text-[#0B0B0F] shadow">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  <span
                    className={`mt-2 text-[11px] font-semibold leading-tight ${
                      isRunning
                        ? "text-[#FB923C]"
                        : isCompleted
                          ? "text-zinc-100"
                          : "text-zinc-400"
                    }`}
                  >
                    {item.stage}. {item.label}
                  </span>

                  <span
                    className={`mt-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                      count > 0
                        ? "bg-white/[0.06] text-zinc-200"
                        : "bg-white/[0.02] text-zinc-600"
                    }`}
                  >
                    {count} {count === 1 ? "lead" : "leads"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
