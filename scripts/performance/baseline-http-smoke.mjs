#!/usr/bin/env node
/**
 * Phase 1 — optional local HTTP smoke timings against a DEV server only.
 *
 * SAFETY: refuses to run if BASE_URL looks like production, or if
 * ALLOW_PERF_HTTP is not set to "1".
 *
 * Usage (local only):
 *   ALLOW_PERF_HTTP=1 BASE_URL=http://127.0.0.1:4000 node scripts/performance/baseline-http-smoke.mjs
 *
 * Does NOT authenticate as admin/voter. Hits public endpoints only.
 */
import fs from "node:fs";
import path from "node:path";

const allow = process.env.ALLOW_PERF_HTTP === "1";
const base = (process.env.BASE_URL || "").replace(/\/$/, "");

function refuse(reason) {
  console.error(`REFUSED: ${reason}`);
  process.exit(2);
}

if (!allow) refuse('Set ALLOW_PERF_HTTP=1 to run (local only).');
if (!base) refuse("BASE_URL required, e.g. http://127.0.0.1:4000");
if (/neon\.tech|render\.com|vercel\.app|railway|supabase/i.test(base)) {
  refuse("BASE_URL appears to be a hosted URL — Phase 1 forbids prod load testing.");
}
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(base)) {
  refuse("BASE_URL must be localhost/127.0.0.1 for Phase 1.");
}

const paths = [
  "/api/public/elections",
  "/api/public/app-data",
  "/api/public/web-push-vapid-public-key",
];

const samples = Number(process.env.SAMPLES || 10);
const results = [];

async function timeOnce(url) {
  const t0 = performance.now();
  let status = 0;
  let bytes = 0;
  let err = null;
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    status = res.status;
    const buf = Buffer.from(await res.arrayBuffer());
    bytes = buf.byteLength;
  } catch (e) {
    err = String(e?.message || e);
  }
  const ms = performance.now() - t0;
  return { ms, status, bytes, err };
}

function stats(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const pct = (p) =>
    sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  const mean = arr.reduce((a, b) => a + b, 0) / (arr.length || 1);
  return {
    n: arr.length,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    mean,
    median: pct(50),
    p95: pct(95),
  };
}

for (const p of paths) {
  const url = `${base}${p}`;
  const runs = [];
  for (let i = 0; i < samples; i++) {
    runs.push(await timeOnce(url));
  }
  const ok = runs.filter((r) => !r.err && r.status > 0);
  results.push({
    url,
    samples,
    statusHistogram: ok.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {}),
    latencyMs: stats(ok.map((r) => r.ms)),
    payloadBytes: stats(ok.map((r) => r.bytes)),
    errors: runs.filter((r) => r.err).map((r) => r.err),
  });
}

const out = {
  kind: "EMPIRICAL_LOCAL_HTTP_SMOKE",
  generatedAt: new Date().toISOString(),
  baseUrl: base,
  note: "Public endpoints only. Latency includes local Next server + whatever DB that server uses.",
  results,
};

const outDir = path.resolve("docs/performance-audit/results");
fs.mkdirSync(outDir, { recursive: true });
const file = path.join(outDir, "http-smoke-local.json");
fs.writeFileSync(file, JSON.stringify(out, null, 2));
console.log(`Wrote ${file}`);
