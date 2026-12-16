#!/usr/bin/env node
/**
 * Shared helpers for Phase 2C.1 benches (isolated local DB only).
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
  "docs/performance-audit/phase-2c1/results",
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
  const line = fs
    .readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("DATABASE_URL="));
  const u = line.slice("DATABASE_URL=".length).trim();
  assertIsolatedDatabaseUrl(u);
  return u;
}

export function baseUrl() {
  return (process.env.BASE_URL || "http://127.0.0.1:4010").replace(/\/$/, "");
}

export function assertBenchHttpAllowed() {
  if (process.env.ALLOW_PERF_HTTP !== "1") {
    throw new Error("Set ALLOW_PERF_HTTP=1");
  }
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function viewerIp(i) {
  return `10.${Math.floor(i / 256) % 256}.${i % 256}.2`;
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
    return { n: 0, median: null, p95: null, p99: null, mean: null };
  }
  const sum = ok.reduce((a, b) => a + b, 0);
  return {
    n: ok.length,
    median: Number(percentile(ok, 50).toFixed(2)),
    p95: Number(percentile(ok, 95).toFixed(2)),
    p99: Number(percentile(ok, 99).toFixed(2)),
    mean: Number((sum / ok.length).toFixed(2)),
  };
}

export async function fetchAppData({
  year = "2088",
  type = "UTGSU",
  electionId,
  fresh = false,
  ifNoneMatch,
  viewerIndex = 0,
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
  const res = await fetch(url.toString(), { headers });
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    status: res.status,
    ms: performance.now() - t0,
    bytes: buf.byteLength,
    etag: res.headers.get("etag"),
    body: res.status === 304 ? null : JSON.parse(buf.toString("utf8")),
  };
}

export async function perfStats({ reset = false } = {}) {
  const url = `${baseUrl()}/api/public/perf-instrument${reset ? "?reset=1" : ""}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, {
      headers: { "X-Forwarded-For": "10.255.0.1" },
    });
    if (res.ok) return (await res.json()).data;
    await sleep(300 * (attempt + 1));
  }
  throw new Error("perf-instrument unavailable after retries");
}

export async function resetPerf() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(`${baseUrl()}/api/public/perf-instrument`, {
      method: "POST",
      headers: { "X-Forwarded-For": "10.255.0.1" },
    });
    if (res.ok) return (await res.json()).data;
    await sleep(300 * (attempt + 1));
  }
  throw new Error("perf reset unavailable after retries");
}

export function writeJson(name, data) {
  fs.mkdirSync(resultsDir, { recursive: true });
  const p = path.join(resultsDir, name);
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
  return p;
}

export function getPrisma() {
  process.env.DATABASE_URL = loadDatabaseUrl();
  const { PrismaClient } = require(
    path.join(root, "backend/node_modules/@prisma/client"),
  );
  return new PrismaClient();
}

export async function resolvePerfElection(
  prisma,
  { titlePrefix = "PERF-C-UTGSU", year = "2088", type = "UTGSU" } = {},
) {
  const election = await prisma.election.findFirst({
    where: { title: { startsWith: titlePrefix }, year, type },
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
  if (!election) throw new Error(`Missing ${titlePrefix}`);
  return election;
}

export function hostInfo() {
  return {
    platform: os.platform(),
    arch: os.arch(),
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model,
    totalMemMb: Number((os.totalmem() / 1024 / 1024).toFixed(1)),
    freeMemMb: Number((os.freemem() / 1024 / 1024).toFixed(1)),
    node: process.version,
  };
}
