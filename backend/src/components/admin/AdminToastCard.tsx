"use client";

import {
  CheckCircle,
  Info,
  WarningCircle,
  X,
  XCircle,
} from "@phosphor-icons/react";
import type { ComponentType } from "react";

import { cn } from "@/lib/utils";

export type AdminToastKind = "success" | "error" | "info" | "warning";

type KindStyle = {
  Icon: ComponentType<{ size?: number; weight?: "bold" | "regular" | "light" }>;
  rail: string;
  icon: string;
};

/** Semantic ink only — no gradients, no glow tiles. */
const KIND_STYLES: Record<AdminToastKind, KindStyle> = {
  success: {
    Icon: CheckCircle,
    rail: "#16a34a",
    icon: "#16a34a",
  },
  error: {
    Icon: XCircle,
    rail: "#dc2626",
    icon: "#dc2626",
  },
  info: {
    Icon: Info,
    rail: "#162B5A",
    icon: "#162B5A",
  },
  warning: {
    Icon: WarningCircle,
    rail: "#d97706",
    icon: "#d97706",
  },
};

export type AdminToastCardProps = {
  kind: AdminToastKind;
  title: string;
  description?: string;
  visible?: boolean;
  onDismiss?: () => void;
};

/**
 * Quiet IEC admin toast — hairline card, semantic left rail, line icon.
 */
export function AdminToastCard({
  kind,
  title,
  description,
  visible = true,
  onDismiss,
}: AdminToastCardProps) {
  const style = KIND_STYLES[kind];
  const { Icon } = style;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "ew-admin-toast pointer-events-auto relative flex w-[min(100vw-2rem,340px)] items-start gap-3 overflow-hidden rounded-xl border border-[rgba(17,24,39,0.08)] bg-white py-3.5 pl-3.5 pr-2.5 shadow-[0_4px_16px_rgba(17,24,39,0.08)]",
        visible ? "ew-admin-toast-enter" : "ew-admin-toast-leave",
      )}
    >
      <span
        className="absolute inset-y-0 left-0 w-0.5"
        style={{ backgroundColor: style.rail }}
        aria-hidden
      />

      <div
        className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center"
        style={{ color: style.icon }}
        aria-hidden
      >
        <Icon size={16} weight="regular" />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-[14px] font-medium leading-5 text-[#111827]">
          {title}
        </p>
        {description ? (
          <p className="mt-0.5 text-[13px] font-normal leading-5 text-[#4b5565]">
            {description}
          </p>
        ) : null}
      </div>

      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[#6b7487] transition-colors hover:bg-[#eceff4] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162B5A]/30"
          aria-label="Dismiss notification"
        >
          <X size={14} weight="bold" />
        </button>
      ) : null}
    </div>
  );
}
