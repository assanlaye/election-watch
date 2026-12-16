"use client";

import type { Icon as PhosphorIcon, IconProps } from "@phosphor-icons/react";
import type { ComponentType } from "react";

import { cn } from "@/lib/utils";

/** Default optical size for sidebar navigation icons. */
export const SIDEBAR_ICON_SIZE = 22;

/** Thin outline weight — never bold / fill / duotone. */
export const SIDEBAR_ICON_WEIGHT = "light" as const;

export type SidebarIconComponent = PhosphorIcon | ComponentType<IconProps>;

type SidebarIconProps = {
  icon: SidebarIconComponent;
  /** Defaults to {@link SIDEBAR_ICON_SIZE}. */
  size?: number;
  className?: string;
  color?: string;
  "aria-label"?: string;
  "aria-hidden"?: boolean | "true" | "false";
};

/**
 * Enforces consistent Phosphor `light` icons for the admin sidebar.
 * Active/inactive states change color only — never weight or fill.
 */
export function SidebarIcon({
  icon: Icon,
  size = SIDEBAR_ICON_SIZE,
  className,
  color = "currentColor",
  "aria-label": ariaLabel,
  "aria-hidden": ariaHidden,
}: SidebarIconProps) {
  return (
    <Icon
      size={size}
      weight={SIDEBAR_ICON_WEIGHT}
      color={color}
      className={cn("sidebar-icon shrink-0", className)}
      aria-label={ariaLabel}
      aria-hidden={ariaHidden ?? (ariaLabel ? undefined : true)}
    />
  );
}
