"use client";

import * as React from "react";
import { ICON_STROKE } from "@/lib/iconography";
import { Check, Eye, EyeOff } from "lucide-react";

import { cn } from "@/lib/utils";

type FloatingFieldProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "className"
> & {
  label: string;
  className?: string;
  showCheck?: boolean;
  /** Show an eye control to reveal/hide password text. */
  passwordToggle?: boolean;
  /** `app` matches the mobile sign-in FloatingLabelInput look. */
  variant?: "admin" | "app";
};

export function FloatingField({
  label,
  value,
  className,
  showCheck = true,
  passwordToggle = false,
  variant = "admin",
  type,
  placeholder,
  onFocus,
  onBlur,
  ...props
}: FloatingFieldProps) {
  const [focused, setFocused] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const hasValue = String(value ?? "").trim().length > 0;
  const floated = focused || hasValue;
  const isPassword = type === "password" || passwordToggle;
  const revealable = passwordToggle && isPassword;
  const inputType = revealable
    ? showPassword
      ? "text"
      : "password"
    : type;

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
            "pointer-events-none absolute left-3.5 origin-left transition-all duration-200 ease-out",
            revealable ? "right-11" : "right-3.5",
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
          type={inputType}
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
          className={cn(
            "w-full bg-transparent pb-2.5 pt-[22px] text-base font-medium text-[#0f1729] outline-none",
            revealable && "pr-10",
          )}
        />
        {revealable ? (
          <button
            type="button"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setShowPassword((open) => !open)}
            className="absolute right-2 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#6b7285] transition hover:bg-[#F3F4F6] hover:text-[#162B5A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#162B5A]/30"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden />
            ) : (
              <Eye className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden />
            )}
          </button>
        ) : null}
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
      <input
        {...props}
        type={inputType}
        value={value}
        aria-label={label}
        placeholder={placeholder || label}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        className={cn(
          "w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground",
          revealable && "pr-2",
        )}
      />
      {revealable ? (
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setShowPassword((open) => !open)}
          className="ml-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={showPassword ? "Hide password" : "Show password"}
        >
          {showPassword ? (
            <EyeOff className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden />
          ) : (
            <Eye className="h-4 w-4" strokeWidth={ICON_STROKE} aria-hidden />
          )}
        </button>
      ) : showCheck && hasValue && !focused ? (
        <Check className="ml-2 h-4 w-4 shrink-0 text-[#3D9B78]" strokeWidth={ICON_STROKE} />
      ) : null}
    </div>
  );
}
