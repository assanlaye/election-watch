"use client";

import { Check } from "lucide-react";

import { ICON_STROKE } from "@/lib/iconography";
import { cn } from "@/lib/utils";

export type LaunchStepId = "roster" | "confirm" | "review" | "start";

export const LAUNCH_STEPS: { id: LaunchStepId; label: string }[] = [
  { id: "roster", label: "Voter roster" },
  { id: "confirm", label: "Confirm details" },
  { id: "review", label: "Review election" },
  { id: "start", label: "Launch election" },
];

export function isLaunchStep(value: string | null | undefined): value is LaunchStepId {
  return LAUNCH_STEPS.some((s) => s.id === value);
}

type LaunchWizardNavProps = {
  step: LaunchStepId;
  canReach: (id: LaunchStepId) => boolean;
  isComplete: (id: LaunchStepId) => boolean;
  onSelect: (id: LaunchStepId) => void;
  /** Replaces "Voter roster" when the election has a choice. */
  firstStepLabel?: string;
};

function stepIndex(id: LaunchStepId) {
  return LAUNCH_STEPS.findIndex((s) => s.id === id);
}

export function LaunchWizardNav({
  step,
  canReach,
  isComplete,
  onSelect,
  firstStepLabel,
}: LaunchWizardNavProps) {
  const steps = LAUNCH_STEPS.map((s) =>
    s.id === "roster" && firstStepLabel ? { ...s, label: firstStepLabel } : s,
  );
  const currentIdx = stepIndex(step);

  return (
    <>
      {/* Desktop: vertical progress rail */}
      <nav
        aria-label="Launch steps"
        className="sticky top-6 hidden min-h-[360px] w-[232px] shrink-0 self-start border-r border-border pr-6 md:block"
      >
        <ol className="relative m-0 list-none p-0">
          {steps.map((s, i) => {
            const active = s.id === step;
            const done = isComplete(s.id);
            const disabled = active || !canReach(s.id);
            const isLast = i === steps.length - 1;

            return (
              <li key={s.id} className="relative flex gap-3 pb-8 last:pb-0">
                {!isLast ? (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute left-[11px] top-6 h-[calc(100%-24px)] w-px",
                      done
                        ? "bg-election-navy/40"
                        : "bg-border",
                    )}
                  />
                ) : null}
                <button
                  type="button"
                  disabled={disabled}
                  aria-current={active ? "step" : undefined}
                  onClick={() => {
                    if (!disabled) onSelect(s.id);
                  }}
                  className={cn(
                    "group relative z-[1] flex w-full items-start gap-3 text-left",
                    disabled && !active
                      ? "cursor-not-allowed opacity-50"
                      : active ? "cursor-default" : "cursor-pointer",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-6 w-6 shrink-0 place-content-center rounded-full text-[11px] font-semibold leading-none",
                      active &&
                        "bg-election-navy text-white",
                      done &&
                        !active &&
                        "border border-election-navy bg-white text-election-navy",
                      !active &&
                        !done &&
                        "border border-muted-foreground/35 bg-transparent text-muted-foreground",
                    )}
                  >
                    {done && !active ? (
                      <Check size={12} strokeWidth={ICON_STROKE} />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span
                    className={cn(
                      "pt-0.5 text-sm leading-snug",
                      active
                        ? "font-semibold text-election-navy"
                        : done
                          ? "font-medium text-foreground"
                          : "font-normal text-muted-foreground",
                    )}
                  >
                    {s.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Mobile: compact horizontal progress */}
      <nav
        aria-label="Launch steps"
        className="mb-6 border-b border-border pb-4 md:hidden"
      >
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-election-navy">
            {steps[currentIdx]?.label}
          </p>
          <p className="text-xs tabular-nums text-muted-foreground">
            Step {currentIdx + 1} of {steps.length}
          </p>
        </div>
        <ol className="mt-3 flex items-center gap-0">
          {steps.map((s, i) => {
            const active = s.id === step;
            const done = isComplete(s.id);
            const disabled = active || !canReach(s.id);
            const isLast = i === steps.length - 1;

            return (
              <li key={s.id} className="flex flex-1 items-center">
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={s.label}
                  aria-current={active ? "step" : undefined}
                  onClick={() => {
                    if (!disabled) onSelect(s.id);
                  }}
                  className={cn(
                    "grid h-6 w-6 shrink-0 place-content-center rounded-full text-[11px] font-semibold",
                    active && "bg-election-navy text-white",
                    done &&
                      !active &&
                      "border border-election-navy bg-white text-election-navy",
                    !active &&
                      !done &&
                      "border border-muted-foreground/35 text-muted-foreground",
                    disabled && !active && "opacity-50",
                  )}
                >
                  {done && !active ? (
                    <Check size={12} strokeWidth={ICON_STROKE} />
                  ) : (
                    i + 1
                  )}
                </button>
                {!isLast ? (
                  <span
                    aria-hidden
                    className={cn(
                      "mx-1 h-px flex-1",
                      done ? "bg-election-navy/40" : "bg-border",
                    )}
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
