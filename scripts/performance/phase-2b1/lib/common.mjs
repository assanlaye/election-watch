#!/usr/bin/env node
/**
 * Shared helpers for Phase 2B.1 local benchmarks.
 * Refuses hosted DBs; uses synthetic perf datasets only.
 */
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { assertIsolatedDatabaseUrl } from "../../phase-2a/lib/refuse-production-db.mjs";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(__dirname, "../../../..");
export const resultsDir = path.join(
  root,
  "docs/performance-audit/phase-2b1/results",
);
export const phase2aResults = path.join(
  root,
  "docs/performance-audit/phase-2a/results",
);

export function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) {
    const u = process.env.DATABASE_URL.trim();
    assertIsolatedDatabaseUrl(u);
    return u;
  }
  const envFile = path.join(phase2aResults, "local-db.env");
  if (!fs.existsSync(envFile)) {
    throw new Error("Missing phase-2a/results/local-db.env — start portable PG first");
  }
  const line = fs
    .readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("DATABASE_URL="));
  if (!line) throw new Error("DATABASE_URL missing in local-db.env");
  const u = line.slice("DATABASE_URL=".length).trim();
  assertIsolatedDatabaseUrl(u);
  return u;
}

export function baseUrl() {
  return (process.env.BASE_URL || "http://127.0.0.1:4010").replace(/\/$/, "");
}

export function assertBenchHttpAllowed() {
  if (process.env.ALLOW_PERF_HTTP !== "1") {
    throw new Error("Set ALLOW_PERF_HTTP=1 for Phase 2B.1 HTTP benches");
  }
}

export function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[idx];
}

export function summarizeLatencies(msList) {
  const ok = msList.filter((x) => Number.isFinite(x)).slice().sort((a, b) => a - b);
  if (!ok.length) {
    return { n: 0, median: null, p95: null, p99: null, mean: null, min: null, max: null };
  }
  const sum = ok.reduce((a, b) => a + b, 0);
  return {
    n: ok.length,
    median: Number(percentile(ok, 50).toFixed(2)),
    p95: Number(percentile(ok, 95).toFixed(2)),
    p99: Number(percentile(ok, 99).toFixed(2)),
    mean: Number((sum / ok.length).toFixed(2)),
    min: Number(ok[0].toFixed(2)),
    max: Number(ok[ok.length - 1].toFixed(2)),
  };
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function viewerIp(viewerIndex) {
  // Unique synthetic IPs so public rate-limit buckets do not collide in benches.
  const a = 10;
  const b = Math.floor(viewerIndex / 256) % 256;
  const c = viewerIndex % 256;
  return `${a}.${b}.${c}.1`;
}

export async function fetchAppData({
  year = "2088",
  type = "UTGSU",
  electionId,
  fresh = false,
  ifNoneMatch,
  viewerIndex = 0,
  signal,
} = {}) {
  const url = new URL(`${baseUrl()}/api/public/app-data`);
  if (year) url.searchParams.set("year", year);
  if (type) url.searchParams.set("type", type);
  if (electionId) url.searchParams.set("electionId", electionId);
  if (fresh) url.searchParams.set("fresh", "1");

  const headers = {
    Accept: "application/json",
    "X-Forwarded-For": viewerIp(viewerIndex),
  };
  if (ifNoneMatch && !fresh) headers["If-None-Match"] = ifNoneMatch;

  const t0 = performance.now();
  const res = await fetch(url.toString(), { method: "GET", headers, signal });
  const buf = Buffer.from(await res.arrayBuffer());
  const ms = performance.now() - t0;
  return {
    status: res.status,
    ms,
    bytes: buf.byteLength,
    etag: res.headers.get("etag"),
    cacheControl: res.headers.get("cache-control"),
    body: res.status === 304 ? null : (() => {
      try {
        return JSON.parse(buf.toString("utf8"));
      } catch {
        return null;
      }
    })(),
    headersBytes:
      [...res.headers.entries()].reduce(
        (s, [k, v]) => s + k.length + v.length + 4,
        0,
      ) + 64,
  };
}

export async function perfStats({ reset = false } = {}) {
  const url = `${baseUrl()}/api/public/perf-instrument${reset ? "?reset=1" : ""}`;
  const res = await fetch(url, {
    headers: { "X-Forwarded-For": "10.255.255.1" },
  });
  if (!res.ok) {
    return {
      enabled: false,
      unavailable: true,
      status: res.status,
      tallyAggregations: null,
      tallyBypassCache: null,
      sqlQueries: null,
      cacheHits: null,
      cacheMisses: null,
      cacheStampedeStarts: null,
      cacheMaxInflightPerKey: null,
      serializeCount: null,
      http200: null,
      http304: null,
      http429: null,
      traces: [],
    };
  }
  return (await res.json()).data;
}

export async function resetPerf() {
  const res = await fetch(`${baseUrl()}/api/public/perf-instrument`, {
    method: "POST",
    headers: { "X-Forwarded-For": "10.255.255.1" },
  });
  if (!res.ok) {
    return { enabled: false, unavailable: true, status: res.status };
  }
  return (await res.json()).data;
}

export function writeJson(name, data) {
  fs.mkdirSync(resultsDir, { recursive: true });
  const p = path.join(resultsDir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
  return p;
}

export function resourceSample() {
  const mem = process.memoryUsage();
  return {
    at: new Date().toISOString(),
    freeMemMb: Number((os.freemem() / 1024 / 1024).toFixed(1)),
    totalMemMb: Number((os.totalmem() / 1024 / 1024).toFixed(1)),
    loadAvg: os.loadavg(),
    rssMb: Number((mem.rss / 1024 / 1024).toFixed(1)),
  };
}

export function getPrisma() {
  const databaseUrl = loadDatabaseUrl();
  process.env.DATABASE_URL = databaseUrl;
  const { PrismaClient } = require(
    path.join(root, "backend/node_modules/@prisma/client"),
  );
  return new PrismaClient();
}

/** Independent SQL oracle for live tallies (same election, no API cache). */
export async function oracleTallies(prisma, electionId) {
  const rows = await prisma.$queryRaw`
    WITH scoped AS (
      SELECT b.id, b."stationId", b."selectionsJson"
      FROM "Ballot" b
      WHERE b."electionId" = ${electionId}
    ),
    totals AS (
      SELECT COUNT(*)::int AS "ballotCount" FROM scoped
    ),
    votes AS (
      SELECT sel.value AS "candidateId", COUNT(*)::int AS votes
      FROM scoped s,
      LATERAL jsonb_each_text(s."selectionsJson"::jsonb) AS sel
      WHERE sel.value IS NOT NULL AND sel.value <> ''
      GROUP BY sel.value
    )
    SELECT v."candidateId", v.votes, t."ballotCount"
    FROM votes v CROSS JOIN totals t
    UNION ALL
    SELECT NULL, 0, t."ballotCount" FROM totals t
    WHERE NOT EXISTS (SELECT 1 FROM votes)
  `;
  const votesByCandidate = {};
  let ballotCount = 0;
  for (const r of rows) {
    ballotCount = r.ballotCount;
    if (r.candidateId) votesByCandidate[r.candidateId] = r.votes;
  }
  return { votesByCandidate, ballotCount };
}

export async function resolvePerfElection(prisma, {
  titlePrefix = "PERF-C-UTGSU",
  year = "2088",
  type = "UTGSU",
} = {}) {
  const election = await prisma.election.findFirst({
    where: {
      title: { startsWith: titlePrefix },
      year,
      type,
    },
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      status: true,
      resultsPublishedAt: true,
      showLiveResultsToPublic: true,
    },
  });
  if (!election) throw new Error(`No election matching ${titlePrefix} ${year} ${type}`);
  return election;
}
