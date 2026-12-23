"use client";

import { useId } from "react";

import { cn } from "@/lib/utils";

/** Who can vote: every student of the association, or an uploaded roster. */
export function VoterAccessChoice({
  association,
  usesRoster,
  disabled,
  onChange,
}: {
  association: string;
  usesRoster: boolean;
  disabled?: boolean;
  onChange: (usesRoster: boolean) => void;
}) {
  const name = useId();
  const options = [
    {
      roster: false,
      label: `All ${association} students`,
      hint: `Any student whose home association is ${association} can vote. No upload needed.`,
    },
    {
      roster: true,
      label: "Roster",
      hint: `Only ${association} students on the list you upload can vote.`,
    },
  ];

  return (
    <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-2">
      <legend className="sr-only">Who can vote</legend>
      {options.map((option) => {
        const checked = option.roster === usesRoster;
        return (
          <label
            key={option.label}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors focus-within:ring-2 focus-within:ring-election-navy focus-within:ring-offset-2",
              checked
                ? "border-election-navy bg-[#F5F7FA]"
                : "border-border bg-white hover:border-election-navy/50",
              disabled && "cursor-not-allowed opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              checked={checked}
              onChange={() => onChange(option.roster)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-election-navy"
            />
            <span>
              <span className="block text-sm font-bold text-election-navy">
                {option.label}
              </span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                {option.hint}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
