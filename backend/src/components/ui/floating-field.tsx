"use client";

import * as React from "react";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

type FloatingFieldProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "className"
> & {
  label: string;
  className?: string;
  showCheck?: boolean;
  /** `app` matches the mobile sign-in FloatingLabelInput look. */
  variant?: "admin" | "app";
};

export function FloatingField({
  label,
  value,
  className,
  showCheck = true,
  variant = "admin",
  onFocus,
  onBlur,
  ...props
}: FloatingFieldProps) {
  const [focused, setFocused] = React.useState(false);
  const hasValue = String(value ?? "").trim().length > 0;
  const floated = focused || hasValue;

  if (variant === "app") {
    return (
      <div
        className={cn(
          "relative flex min-h-14 w-full flex-col justify-end rounded-md border bg-white px-3.5 transition",
          focused ? "border-[#162B5A] border-[1.5px]" : "border-[#E2E6EE]",
          className,
        )}
      >
        <span
          className={cn(
            "pointer-events-none absolute left-3.5 right-3.5 origin-left transition-all duration-200 ease-out",
            floated
              ? "top-2 text-xs"
              : "top-[18px] text-base",
            focused ? "text-[#162B5A]" : "text-[#6b7285]",
          )}
        >
          {label}
        </span>
        <input
          {...props}
          value={value}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholder=""
          className="w-full bg-transparent pb-2.5 pt-[22px] text-base font-medium text-[#0f1729] outline-none"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex w-full items-center rounded-xl border bg-card px-3 py-2.5 transition",
        focused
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
          focused
            ? "text-[#3B8FE8]"
            : hasValue
              ? "text-[#3D9B78]"
              : "text-muted-foreground",
        )}
      >
        {label}
      </span>
      <input
        {...props}
        value={value}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
      />
      {showCheck && hasValue && !focused ? (
        <Check className="ml-2 h-4 w-4 shrink-0 text-[#3D9B78]" strokeWidth={2.5} />
      ) : null}
    </div>
  );
}
