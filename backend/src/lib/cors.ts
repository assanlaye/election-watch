import { NextRequest } from "next/server";

const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:8081",
  "http://localhost:19006",
  "http://localhost:4000",
  "https://electionwatch.live",
  "https://www.electionwatch.live",
  "https://local.electionwatch.live",
  "https://electionwatchapp.vercel.app",
];

/** Always permitted even when CORS_ORIGINS on Render omits them. */
const BUILTIN_PWA_ORIGINS = [
  "https://electionwatch.live",
  "https://www.electionwatch.live",
  "https://local.electionwatch.live",
  "https://electionwatchapp.vercel.app",
];

function allowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  // Always keep local Expo/dev origins — Render CORS_ORIGINS often omits them
  // and then Home shows "No election" / Voting ended with empty data.
  const fromEnv = raw?.trim()
    ? raw.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  return [...new Set([...DEFAULT_ORIGINS, ...fromEnv, ...BUILTIN_PWA_ORIGINS])];
}

function isAllowedOrigin(origin: string, allowed: string[]): boolean {
  if (allowed.includes("*")) return true;
  if (allowed.includes(origin)) return true;
  if (BUILTIN_PWA_ORIGINS.includes(origin)) return true;

  try {
    const { hostname, protocol } = new URL(origin);
    if (protocol !== "https:" && protocol !== "http:") return false;
    // Local Expo web / Metro (any port).
    if (
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]"
    ) {
      return true;
    }
    // Production custom domain + Vercel student PWA / previews.
    if (
      hostname === "electionwatch.live" ||
      hostname === "www.electionwatch.live" ||
      hostname === "local.electionwatch.live" ||
      hostname === "electionwatchapp.vercel.app"
    ) {
      return true;
    }
    // Any subdomain of the production domain (Clerk local.electionwatch.live, etc.).
    if (hostname.endsWith(".electionwatch.live")) {
      return true;
    }
    if (
      hostname.endsWith(".vercel.app") &&
      hostname.startsWith("electionwatchapp-")
    ) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function corsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin");
  const allowed = allowedOrigins();
  const headers = new Headers();
  if (origin && isAllowedOrigin(origin, allowed)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  } else if (!origin) {
    headers.set("Access-Control-Allow-Origin", "*");
  }
  headers.set("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, If-None-Match",
  );
  headers.set("Access-Control-Expose-Headers", "ETag, Retry-After");
  headers.set("Access-Control-Max-Age", "86400");
  return headers;
}

export function withCors(req: NextRequest, res: Response) {
  const cors = corsHeaders(req);
  // Redirect / opaque responses have immutable headers — rebuild instead of set().
  try {
    cors.forEach((value, key) => res.headers.set(key, value));
    return res;
  } catch {
    const merged = new Headers(res.headers);
    cors.forEach((value, key) => merged.set(key, value));
    return new Response(res.body, {
      status: res.status,
      statusText: res.statusText,
      headers: merged,
    });
  }
}

export function preflight(req: NextRequest) {
  return withCors(req, new Response(null, { status: 204 }));
}
