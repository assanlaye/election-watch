"use client";

import { clearAdminViewCache } from "@/lib/adminViewCache";

const TOKEN_KEY = "ew_iec_token";
const USER_KEY = "ew_iec_user";

export type AdminAssignment = {
  id: string;
  unitId: string;
  unitCode: string;
  unitName: string;
  unitKind: string;
  role: string;
};

export type AdminUser = {
  id: string;
  username: string;
  role: "chairman" | "unit_admin";
  isUniversityAdmin?: boolean;
  activeUnitCode?: string;
  assignments?: AdminAssignment[];
};

export function getToken() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AdminUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export function setSession(token: string, user: AdminUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("marble_utg_admin_auth_v1");
  clearAdminViewCache();
}

/**
 * Confirms the stored bearer token with the API before any protected admin
 * chrome is shown. A leftover localStorage user is not enough.
 */
export async function validateAdminSession(): Promise<AdminUser | null> {
  const token = getToken();
  const user = getStoredUser();
  if (!token || !user) {
    if (token || user) clearSession();
    return null;
  }
  const res = await fetch("/api/admin/elections", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) {
    clearSession();
    return null;
  }
  if (!res.ok) {
    throw new Error(
      res.status === 403
        ? "No active organization assignment"
        : "Could not verify session",
    );
  }
  return user;
}

export async function api<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init?.json !== undefined) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(path, {
    ...init,
    headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (res.status === 401) {
    clearSession();
    if (
      typeof window !== "undefined" &&
      !window.location.pathname.startsWith("/login")
    ) {
      window.location.href = "/login";
    }
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error(data?.error ? stringifyError(data.error) : res.statusText);
  }
  return data as T;
}

function stringifyError(error: unknown) {
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return "Request failed";
  }
}
