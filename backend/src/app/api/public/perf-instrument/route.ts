import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";
import {
  perfEnabled,
  perfReset,
  perfSnapshot,
} from "@/lib/perfInstrument";
import { prisma } from "@/lib/prisma";
import { __ttlCacheDebug } from "@/lib/ttlCache";

/**
 * Removable Phase 2C.1 instrumentation endpoint.
 * Returns 404 unless PERF_INSTRUMENT=1 (local benches only).
 * Never returns connection strings or credentials.
 */
export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

async function dbConnectionStats() {
  try {
    const rows = await prisma.$queryRaw<
      {
        total: number;
        active: number;
        idle: number;
        idle_in_tx: number;
      }[]
    >`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE state = 'active')::int AS active,
        COUNT(*) FILTER (WHERE state = 'idle')::int AS idle,
        COUNT(*) FILTER (WHERE state = 'idle in transaction')::int AS idle_in_tx
      FROM pg_stat_activity
      WHERE datname = current_database()
    `;
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!perfEnabled()) {
    return withCors(
      req,
      Response.json({ error: "Not found" }, { status: 404 }),
    );
  }
  const { searchParams } = new URL(req.url);
  if (searchParams.get("reset") === "1") {
    perfReset();
  }
  const snap = perfSnapshot();
  const dbConnections = await dbConnectionStats();
  return withCors(
    req,
    Response.json({
      data: {
        ...snap,
        dbConnections,
        ttlCache: __ttlCacheDebug(),
      },
    }),
  );
}

export async function POST(req: NextRequest) {
  if (!perfEnabled()) {
    return withCors(
      req,
      Response.json({ error: "Not found" }, { status: 404 }),
    );
  }
  perfReset();
  const snap = perfSnapshot();
  const dbConnections = await dbConnectionStats();
  return withCors(
    req,
    Response.json({
      data: {
        ...snap,
        dbConnections,
        ttlCache: __ttlCacheDebug(),
      },
      reset: true,
    }),
  );
}
