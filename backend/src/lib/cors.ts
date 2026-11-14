import { NextRequest } from "next/server";

const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:8081",
  "http://localhost:19006",
  "http://localhost:4000",
  "https://electionwatchapp.vercel.app",
];

/** Always permitted even when CORS_ORIGINS on Render omits them. */
const BUILTIN_PWA_ORIGINS = ["https://electionwatchapp.vercel.app"];

function allowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (!raw?.trim()) return DEFAULT_ORIGINS;
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function isAllowedOrigin(origin: string, allowed: string[]): boolean {
  if (allowed.includes("*")) return true;
  if (allowed.includes(origin)) return true;
  if (BUILTIN_PWA_ORIGINS.includes(origin)) return true;

  try {
    const { hostname, protocol } = new URL(origin);
    if (protocol !== "https:" && protocol !== "http:") return false;
    // Production + Vercel preview URLs for the student PWA.
    if (hostname === "electionwatchapp.vercel.app") return true;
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
    "Content-Type, Authorization",
  );
  headers.set("Access-Control-Max-Age", "86400");
  return headers;
}

export function withCors(req: NextRequest, res: Response) {
  const headers = corsHeaders(req);
  headers.forEach((value, key) => res.headers.set(key, value));
  return res;
}

export function preflight(req: NextRequest) {
  return withCors(req, new Response(null, { status: 204 }));
}
