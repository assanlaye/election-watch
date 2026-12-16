#!/usr/bin/env node
/**
 * Bounded concurrency live-results measurement (1/5/10/25 viewers).
 * Does NOT change app polling — simulates concurrent GET patterns.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const resultsDir = path.resolve(
  __dirname,
  "../../../docs/performance-audit/phase-2a/results",
);
const base = (process.env.BASE_URL || "http://127.0.0.1:4000").replace(/\/$/, "");
if (process.env.ALLOW_PERF_HTTP !== "1") {
  console.error("Set ALLOW_PERF_HTTP=1");
  process.exit(2);
}

async function once(url) {
  const t0 = performance.now();
  const res = await fetch(url);
  const buf = Buffer.from(await res.arrayBuffer());
  return {
    ms: performance.now() - t0,
    status: res.status,
    bytes: buf.byteLength,
    ok: res.ok,
  };
}

async function wave(concurrency, url, rounds = 10) {
  const all = [];
  for (let r = 0; r < rounds; r++) {
    const batch = await Promise.all(
      Array.from({ length: concurrency }, () => once(url)),
    );
    all.push(...batch);
  }
  const ok = all.filter((x) => x.ok);
  const mean = ok.reduce((s, x) => s + x.ms, 0) / (ok.length || 1);
  return {
    concurrency,
    rounds,
    requests: all.length,
    ok: ok.length,
    meanMs: Number(mean.toFixed(2)),
    meanBytes: Math.round(
      ok.reduce((s, x) => s + x.bytes, 0) / (ok.length || 1),
    ),
  };
}

const electionId = process.env.PERF_ELECTION_ID || "";
const normal = `${base}/api/public/app-data${electionId ? `?electionId=${electionId}` : ""}`;
const fresh = `${base}/api/public/app-data?fresh=1${electionId ? `&electionId=${electionId}` : ""}`;

const out = {
  kind: "EMPIRICAL_LIVE_RESULTS_BOUNDED",
  generatedAt: new Date().toISOString(),
  note: "Bounded local concurrency only. Large N are projections in docs.",
  normal: {},
  fresh: {},
};
for (const c of [1, 5, 10, 25]) {
  out.normal[`c${c}`] = await wave(c, normal);
  out.fresh[`c${c}`] = await wave(c, fresh);
}

fs.mkdirSync(resultsDir, { recursive: true });
fs.writeFileSync(
  path.join(resultsDir, "live-results-bounded.json"),
  JSON.stringify(out, null, 2),
);
console.log(JSON.stringify(out, null, 2));
