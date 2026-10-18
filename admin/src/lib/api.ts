const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

const TOKEN_KEY = "election_watch_admin_token_v1";
const SESSION_KEY = "election_watch_admin_session_v1";

export type AdminRole = "superadmin" | "polling_officer";

export type AdminSession = {
  role: AdminRole;
  username: string;
  officerId?: string | null;
};

let memoryToken: string | null = null;

export function getToken(): string | null {
  if (memoryToken) return memoryToken;
  memoryToken = sessionStorage.getItem(TOKEN_KEY);
  return memoryToken;
}

export function getSession(): AdminSession | null {
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminSession;
  } catch {
    return null;
  }
}

export function setAuth(token: string, session: AdminSession) {
  memoryToken = token;
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearAuth() {
  memoryToken = null;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data.error === "string" ? data.error : `Request failed (${res.status})`,
    );
  }
  return data as T;
}

export async function login(username: string, password: string) {
  const data = await api<{ token: string; session: AdminSession }>(
    "/api/admin/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ username, password }),
    },
  );
  setAuth(data.token, data.session);
  return data.session;
}

export async function logout() {
  try {
    await api("/api/admin/auth/logout", { method: "POST" });
  } catch {
    // ignore network errors on logout
  }
  clearAuth();
}

export async function fetchMe() {
  return api<AdminSession>("/api/admin/me");
}
