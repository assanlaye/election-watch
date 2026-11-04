import { NextRequest } from "next/server";

const DEFAULT_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:8081",
  "http://localhost:19006",
  "http://localhost:4000",
];

function allowedOrigins() {
  const raw = process.env.CORS_ORIGINS;
  if (!raw?.trim()) return DEFAULT_ORIGINS;
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

export function corsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin");
  const allowed = allowedOrigins();
  const headers = new Headers();
  if (origin && allowed.includes(origin)) {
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
