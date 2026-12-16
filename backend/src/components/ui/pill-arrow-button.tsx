"use client";

import { ArrowRight } from "lucide-react";
import { ICON_STROKE } from "@/lib/iconography";

import { cn } from "@/lib/utils";

type PillArrowButtonProps = {
  label: string;
  type?: "button" | "submit" | "reset";
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  /** Center the label; glossy arrow disc stays on the right (app sign-in). */
  centerLabel?: boolean;
  compact?: boolean;
  backgroundColor?: string;
  labelColor?: string;
};

function parseHex(hex: string): [number, number, number] {
  const n = hex.replace("#", "").trim();
  const full =
    n.length === 3
      ? n
          .split("")
          .map((c) => c + c)
          .join("")
      : n.padEnd(6, "0").slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

function mix(hex: string, other: string, t: number) {
  const a = parseHex(hex);
  const b = parseHex(other);
  return toHex(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  );
}

function luminance(hex: string) {
  const [r, g, b] = parseHex(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function discGradient(bg: string): [string, string, string] {
  const light = luminance(bg) > 0.62;
  if (light) {
    return [
      mix(bg, "#000000", 0.12),
      mix(bg, "#000000", 0.22),
      mix(bg, "#000000", 0.38),
    ];
  }
  return [
    mix(bg, "#ffffff", 0.32),
    bg,
    mix(bg, "#000000", 0.38),
  ];
}

/** Continue-style pill CTA: label + glossy arrow disc (matches app sign-in). */
export function PillArrowButton({
  label,
  type = "button",
  onClick,
  disabled = false,
  className,
  centerLabel = false,
  compact = false,
  backgroundColor = "#162b5a",
  labelColor = "#ffffff",
}: PillArrowButtonProps) {
  const [top, mid, bot] = discGradient(backgroundColor);
  const arrowColor = luminance(mid) > 0.55 ? "#0f1729" : "#ffffff";
  const discSize = compact ? 36 : 44;

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "relative inline-flex w-full items-center rounded-full transition active:opacity-90 disabled:pointer-events-none disabled:opacity-70",
        compact ? "h-12 pl-3 pr-1" : "h-[52px] pl-5 pr-1",
        centerLabel ? "justify-center pl-1" : "justify-between",
        className,
      )}
      style={{ backgroundColor }}
    >
      <span
        className={cn(
          "min-w-0 truncate font-bold tracking-tight",
          compact ? "text-sm" : "text-[15px]",
          centerLabel && "absolute inset-x-0 text-center",
        )}
        style={{ color: labelColor }}
      >
        {label}
      </span>
      <span
        className={cn(
          "relative z-10 inline-flex shrink-0 items-center justify-center rounded-full border border-white/20 shadow-md",
          centerLabel && "ml-auto",
        )}
        style={{
          width: discSize,
          height: discSize,
          background: `linear-gradient(145deg, ${top} 0%, ${mid} 45%, ${bot} 100%)`,
        }}
      >
        <ArrowRight
          className={compact ? "h-4 w-4" : "h-[18px] w-[18px]"}
          color={arrowColor}
          strokeWidth={ICON_STROKE}
        />
      </span>
    </button>
  );
}
