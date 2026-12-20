import type { Href } from "expo-router";
import type { useRouter } from "expo-router";

type AppRouter = ReturnType<typeof useRouter>;

/**
 * Tab screens that sit beside Home/People/Results/Parties and should return
 * to wherever the user was — not blindly to Home via broken tab history.
 */
const SECONDARY_ROOTS = new Set(["faq", "about", "announcements"]);

let lastReturnPath: string = "/home";

function normalizePath(pathname: string | null | undefined): string {
  const raw = (pathname || "").trim();
  if (!raw || raw === "/") return "/home";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

function isSecondaryPath(pathname: string): boolean {
  const root = pathname.split("/").filter(Boolean)[0] || "";
  return SECONDARY_ROOTS.has(root);
}

/** Call on path changes inside the tabs shell (skip secondary screens). */
export function rememberNavPath(pathname: string | null | undefined) {
  const path = normalizePath(pathname);
  if (isSecondaryPath(path)) return;
  lastReturnPath = path;
}

export function getReturnPath(): string {
  return lastReturnPath || "/home";
}

/**
 * Leave a secondary screen (FAQ / About / Announcements).
 * Prefer the remembered primary path — Expo tab `back()` often jumps to Home.
 */
export function leaveSecondaryScreen(router: AppRouter, fallback: Href = "/home") {
  const target = (getReturnPath() || fallback) as Href;
  router.replace(target);
}

/**
 * One-level back with an explicit parent when history is unreliable
 * (nested tab routes on web).
 */
export function goToParentOrBack(router: AppRouter, parentHref: Href) {
  router.replace(parentHref);
}
