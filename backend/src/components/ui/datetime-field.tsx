"use client";

import * as React from "react";
import { ICON_STROKE } from "@/lib/iconography";
import { Calendar as CalendarIcon, Check, ChevronLeft, ChevronRight } from "lucide-react";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const NAVY = "#162B5A";
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** Parse `YYYY-MM-DDTHH:mm` (datetime-local) into parts. */
export function parseLocalDateTime(value: string): Date | null {
  if (!value) return null;
  const m = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2})?$/,
  );
  if (!m) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const day = Number(m[3]);
  const h = Number(m[4]);
  const mi = Number(m[5]);
  const d = new Date(y, mo, day, h, mi, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toLocalDateTimeValue(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDisplay(d: Date | null): string {
  if (!d) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function startWeekday(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

function sameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

type DateTimeFieldProps = {
  label: string;
  value: string;
  onChange: (next: string) => void;
  required?: boolean;
  className?: string;
  disabled?: boolean;
  /** Earliest selectable moment (defaults to now). */
  minDate?: Date;
};

/**
 * Branded voting-ends picker — election navy calendar + time columns.
 * Value format matches `<input type="datetime-local" />` (`YYYY-MM-DDTHH:mm`).
 */
export function DateTimeField({
  label,
  value,
  onChange,
  required,
  className,
  disabled,
  minDate,
}: DateTimeFieldProps) {
  const selected = React.useMemo(() => parseLocalDateTime(value), [value]);
  const [open, setOpen] = React.useState(false);
  const [focused, setFocused] = React.useState(false);

  const initial = selected ?? new Date(Date.now() + 12 * 60 * 60 * 1000);
  const [viewYear, setViewYear] = React.useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = React.useState(initial.getMonth());

  React.useEffect(() => {
    if (!open || !selected) return;
    setViewYear(selected.getFullYear());
    setViewMonth(selected.getMonth());
  }, [open, selected]);

  const hasValue = Boolean(selected);

  const hour24 = selected?.getHours() ?? 18;
  const minute = selected?.getMinutes() ?? 0;
  const isPm = hour24 >= 12;
  const hour12 = ((hour24 + 11) % 12) + 1;

  const floor = minDate ?? new Date();

  function commit(next: Date) {
    onChange(toLocalDateTimeValue(next));
  }

  function withDate(day: number) {
    const base = selected ?? new Date();
    const next = new Date(
      viewYear,
      viewMonth,
      day,
      base.getHours(),
      base.getMinutes(),
      0,
      0,
    );
    // If picking today but time already passed, bump +1h from now.
    if (next.getTime() <= floor.getTime() && sameDay(next, floor)) {
      const bumped = new Date(floor.getTime() + 60 * 60 * 1000);
      bumped.setSeconds(0, 0);
      commit(bumped);
      return;
    }
    commit(next);
  }

  function withTime(nextHour24: number, nextMinute: number) {
    const base = selected ?? new Date(viewYear, viewMonth, new Date().getDate());
    const next = new Date(base);
    next.setHours(nextHour24, nextMinute, 0, 0);
    commit(next);
  }

  const cells: (number | null)[] = [];
  const lead = startWeekday(viewYear, viewMonth);
  for (let i = 0; i < lead; i++) cells.push(null);
  const dim = daysInMonth(viewYear, viewMonth);
  for (let d = 1; d <= dim; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const today = new Date();

  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  return (
    <Popover open={open} onOpenChange={(v) => !disabled && setOpen(v)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={label}
          aria-required={required}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className={cn(
            "relative flex h-12 w-full items-center rounded-xl border bg-card px-3 text-left transition",
            open || focused
              ? "border-election-navy ring-4 ring-[rgba(22,43,90,0.12)]"
              : hasValue
                ? "border-[#7BC9A6]"
                : "border-border hover:border-election-navy/35",
            disabled && "pointer-events-none opacity-60",
            className,
          )}
        >
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-sm",
              hasValue ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            {hasValue ? formatDisplay(selected) : label}
          </span>
          {hasValue && !open ? (
            <Check
              className="ml-2 h-4 w-4 shrink-0 text-[#3D9B78]"
              strokeWidth={ICON_STROKE}
            />
          ) : (
            <CalendarIcon
              className="ml-2 h-4 w-4 shrink-0 text-election-navy/70"
              strokeWidth={ICON_STROKE}
            />
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-auto max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-border bg-white p-0 shadow-[0_18px_50px_rgba(15,23,42,0.16)]"
      >
        <div className="flex flex-col sm:flex-row">
          {/* Calendar */}
          <div className="p-4 sm:w-[280px]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                className="grid h-8 w-8 place-content-center rounded-lg text-election-navy transition hover:bg-[rgba(22,43,90,0.06)]"
                onClick={() => {
                  if (viewMonth === 0) {
                    setViewMonth(11);
                    setViewYear((y) => y - 1);
                  } else setViewMonth((m) => m - 1);
                }}
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={ICON_STROKE} />
              </button>
              <p className="text-sm font-bold tracking-tight text-election-navy">
                {monthLabel(viewYear, viewMonth)}
              </p>
              <button
                type="button"
                aria-label="Next month"
                className="grid h-8 w-8 place-content-center rounded-lg text-election-navy transition hover:bg-[rgba(22,43,90,0.06)]"
                onClick={() => {
                  if (viewMonth === 11) {
                    setViewMonth(0);
                    setViewYear((y) => y + 1);
                  } else setViewMonth((m) => m + 1);
                }}
              >
                <ChevronRight className="h-4 w-4" strokeWidth={ICON_STROKE} />
              </button>
            </div>

            <div className="mb-1 grid grid-cols-7 gap-1">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="grid h-8 place-content-center text-[10px] font-bold uppercase tracking-wide text-muted-foreground"
                >
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, idx) => {
                if (day == null) {
                  return <div key={`e-${idx}`} className="h-9" />;
                }
                const cellDate = new Date(viewYear, viewMonth, day);
                const isSelected = selected ? sameDay(cellDate, selected) : false;
                const isToday = sameDay(cellDate, today);
                const dayStart = new Date(viewYear, viewMonth, day, 23, 59, 59);
                const disabledDay = dayStart.getTime() < floor.getTime() - 1000;

                return (
                  <button
                    key={`${viewYear}-${viewMonth}-${day}`}
                    type="button"
                    disabled={disabledDay}
                    onClick={() => withDate(day)}
                    className={cn(
                      "grid h-9 place-content-center rounded-xl text-sm font-semibold transition",
                      disabledDay && "cursor-not-allowed text-muted-foreground/35",
                      !disabledDay &&
                        !isSelected &&
                        "text-foreground hover:bg-[rgba(22,43,90,0.08)]",
                      isToday &&
                        !isSelected &&
                        "ring-1 ring-inset ring-[rgba(22,43,90,0.25)]",
                      isSelected && "bg-election-navy text-white shadow-sm",
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
              <button
                type="button"
                className="text-xs font-bold text-muted-foreground transition hover:text-election-navy"
                onClick={() => {
                  const d = new Date(Date.now() + 12 * 60 * 60 * 1000);
                  d.setSeconds(0, 0);
                  commit(d);
                  setViewYear(d.getFullYear());
                  setViewMonth(d.getMonth());
                }}
              >
                +12 hours
              </button>
              <button
                type="button"
                className="text-xs font-bold text-election-navy transition hover:opacity-80"
                onClick={() => {
                  const d = new Date();
                  d.setHours(d.getHours() + 1, 0, 0, 0);
                  commit(d);
                  setViewYear(d.getFullYear());
                  setViewMonth(d.getMonth());
                }}
              >
                Today +1h
              </button>
            </div>
          </div>

          {/* Time */}
          <div className="flex border-t border-border sm:border-l sm:border-t-0">
            <TimeColumn
              label="Hour"
              values={hours}
              selected={hour12}
              format={(n) => pad(n)}
              onSelect={(h12) => {
                const next24 = isPm
                  ? h12 === 12
                    ? 12
                    : h12 + 12
                  : h12 === 12
                    ? 0
                    : h12;
                withTime(next24, minute);
              }}
            />
            <TimeColumn
              label="Min"
              values={minutes}
              selected={minute}
              format={(n) => pad(n)}
              onSelect={(m) => withTime(hour24, m)}
            />
            <TimeColumn
              label=""
              values={["AM", "PM"]}
              selected={isPm ? "PM" : "AM"}
              format={(v) => String(v)}
              onSelect={(meridiem) => {
                const pm = meridiem === "PM";
                let h = hour12 % 12;
                if (pm) h += 12;
                withTime(h, minute);
              }}
              narrow
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border bg-[#F7F9FC] px-4 py-2.5">
          <p className="truncate text-xs font-medium text-muted-foreground">
            {selected
              ? formatDisplay(selected)
              : "Select when voting must end"}
          </p>
          <button
            type="button"
            className="rounded-full px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-95"
            style={{ backgroundColor: NAVY }}
            onClick={() => setOpen(false)}
          >
            Done
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TimeColumn<T extends string | number>({
  label,
  values,
  selected,
  format,
  onSelect,
  narrow,
}: {
  label: string;
  values: readonly T[];
  selected: T;
  format: (v: T) => string;
  onSelect: (v: T) => void;
  narrow?: boolean;
}) {
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const root = listRef.current;
    if (!root) return;
    const el = root.querySelector<HTMLElement>("[data-selected='true']");
    if (!el) return;
    // Scroll only inside the column — never the page (scrollIntoView jumps the window).
    const top =
      el.offsetTop - root.clientHeight / 2 + el.clientHeight / 2;
    root.scrollTop = Math.max(0, top);
  }, [selected, values]);

  return (
    <div
      className={cn(
        "flex flex-col border-border",
        narrow ? "w-[64px]" : "w-[72px]",
        "border-l first:border-l-0 sm:first:border-l",
      )}
    >
      {label ? (
        <p className="px-2 py-2 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {label}
        </p>
      ) : (
        <p className="px-2 py-2 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-transparent">
          ·
        </p>
      )}
      <div
        ref={listRef}
        className="h-[220px] overflow-y-auto overscroll-contain px-1.5 pb-3"
      >
        <div className="flex flex-col gap-0.5">
          {values.map((v) => {
            const active = v === selected;
            return (
              <button
                key={String(v)}
                type="button"
                data-selected={active ? "true" : "false"}
                onClick={() => onSelect(v)}
                className={cn(
                  "rounded-lg py-2 text-center text-sm font-semibold transition",
                  active
                    ? "bg-election-navy text-white shadow-sm"
                    : "text-foreground/80 hover:bg-[rgba(22,43,90,0.07)]",
                )}
              >
                {format(v)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
