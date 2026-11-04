"use client";

import * as React from "react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type SearchableSelectOption = {
  value: string;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
};

type SearchableSelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  className?: string;
  emptyText?: string;
};

export function SearchableSelect({
  label,
  value,
  onChange,
  options,
  placeholder = "Select…",
  disabled = false,
  searchable = true,
  className,
  emptyText = "No results",
}: SearchableSelectProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value) ?? null;
  const hasValue = Boolean(selected?.value);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  React.useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const t = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(t);
  }, [open]);

  function highlightMatch(text: string) {
    const q = query.trim();
    if (!q) return text;
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return text;
    return (
      <>
        {text.slice(0, idx)}
        <span className="font-bold text-foreground">
          {text.slice(idx, idx + q.length)}
        </span>
        <span className="text-muted-foreground">
          {text.slice(idx + q.length)}
        </span>
      </>
    );
  }

  return (
    <div className="pt-2">
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (disabled) return;
        setOpen(next);
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-expanded={open}
          className={cn(
            "relative flex w-full items-center rounded-xl border bg-card px-3 py-2.5 text-left text-sm outline-none transition disabled:cursor-not-allowed disabled:opacity-50",
            open
              ? "border-[#3B8FE8] ring-4 ring-[#3B8FE8]/20"
              : hasValue
                ? "border-[#7BC9A6]"
                : "border-border hover:border-[#3B8FE8]/40",
            className,
          )}
        >
          <span
            className={cn(
              "pointer-events-none absolute -top-2 left-3 bg-card px-1 text-[11px] font-semibold",
              open
                ? "text-[#3B8FE8]"
                : hasValue
                  ? "text-[#3D9B78]"
                  : "text-muted-foreground",
            )}
          >
            {label}
          </span>

          <span className="flex min-w-0 flex-1 items-center gap-2 pr-2">
            {open && searchable ? (
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder={selected?.label || placeholder}
                className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              />
            ) : (
              <>
                {selected?.icon ? (
                  <span className="shrink-0 text-base leading-none">
                    {selected.icon}
                  </span>
                ) : null}
                <span
                  className={cn(
                    "truncate",
                    hasValue ? "text-foreground" : "text-muted-foreground",
                  )}
                >
                  {selected?.label || placeholder}
                </span>
              </>
            )}
          </span>

          <span className="ml-auto flex shrink-0 items-center gap-1.5">
            {!open && hasValue ? (
              <Check className="h-4 w-4 text-[#3D9B78]" strokeWidth={2.5} />
            ) : null}
            <ChevronDown
              className={cn(
                "h-4 w-4 text-muted-foreground transition",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-xl border border-border bg-card p-1.5 shadow-[0_12px_40px_rgba(15,23,42,0.12)]"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="max-h-56 overflow-y-auto overscroll-contain pr-0.5">
          {filtered.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              {emptyText}
            </p>
          ) : (
            <ul className="space-y-0.5">
              {filtered.map((option) => {
                const isSelected = option.value === value;
                return (
                  <li key={option.value}>
                    <button
                      type="button"
                      disabled={option.disabled}
                      onClick={() => {
                        if (option.disabled) return;
                        onChange(option.value);
                        setOpen(false);
                        setQuery("");
                      }}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition",
                        option.disabled && "cursor-not-allowed opacity-40",
                        isSelected
                          ? "bg-[#E8F3FC] text-foreground"
                          : "text-foreground hover:bg-[#E8F3FC]",
                      )}
                    >
                      {option.icon ? (
                        <span className="shrink-0 text-base leading-none">
                          {option.icon}
                        </span>
                      ) : null}
                      <span className="min-w-0 flex-1 truncate">
                        {highlightMatch(option.label)}
                      </span>
                      {isSelected ? (
                        <Check
                          className="ml-auto h-4 w-4 shrink-0 text-[#3B8FE8]"
                          strokeWidth={2.5}
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </PopoverContent>
    </Popover>
    </div>
  );
}
