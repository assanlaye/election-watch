"use client";

import { useId } from "react";
import { Switch } from "@/components/ui/switch";

export function resultsVisibilityLabel(showLive: boolean) {
  return showLive ? "Show live counts" : "Hold until publication";
}

export function ResultsVisibilitySwitch({
  showLive,
  disabled,
  onChange,
}: {
  showLive: boolean;
  disabled?: boolean;
  onChange: (showLive: boolean) => void;
}) {
  const id = useId();

  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <label htmlFor={id} className="text-sm font-bold text-election-navy">
          Hold results until publication
        </label>
        <p id={`${id}-hint`} className="mt-1 text-sm leading-5 text-muted-foreground">
          {showLive
            ? "Students can see unofficial vote counts as ballots are cast."
            : "Students can see vote counts after you publish the official results."}
        </p>
      </div>
      <Switch
        id={id}
        aria-describedby={`${id}-hint`}
        checked={!showLive}
        disabled={disabled}
        onCheckedChange={(hold) => onChange(!hold)}
        className="data-[state=checked]:bg-election-navy"
      />
    </div>
  );
}
