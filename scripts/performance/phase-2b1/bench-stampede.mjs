#!/usr/bin/env node
/**
 * Synchronized requests at TTL expiry to measure duplicate tally computations.
 * Does NOT implement single-flight — documents evidence only.
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  resetPerf,
  perfStats,
  sleep,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const year = process.env.PERF_YEAR || "2088";
const type = process.env.PERF_TYPE || "UTGSU";
const N = Number(process.env.PERF_STAMPEDE_N || 25);

const out = {
  kind: "PHASE_2B1_STAMPEDE",
  generatedAt: new Date().toISOString(),
  simultaneous: N,
  appDataTtlMs: 8000,
  mechanismSupport: {
    inFlightDedup: false,
    singleFlight: false,
    perKeyLocking: false,
    sharedPromiseReuse: false,
    refreshCoordination: false,
    evidenceSource: "backend/src/lib/ttlCache.ts cacheGetOrSet — miss path awaits loader() with no shared promise",
  },
  trials: [],
};

for (let trial = 1; trial <= 3; trial++) {
  // Warm then wait past TTL
  await fetchAppData({ year, type, viewerIndex: 9000 + trial });
  await sleep(8500);
  await resetPerf();
  await sleep(20);

  const t0 = performance.now();
  const results = await Promise.all(
    Array.from({ length: N }, (_, i) =>
      fetchAppData({ year, type, viewerIndex: 9100 + trial * 100 + i }),
    ),
  );
  const wallMs = performance.now() - t0;
  const stats = await perfStats();

  out.trials.push({
    trial,
    wallMs: Number(wallMs.toFixed(2)),
    statuses: results.reduce((m, r) => {
      m[r.status] = (m[r.status] || 0) + 1;
      return m;
    }, {}),
    latency: {
      mean: Number(
        (results.reduce((s, r) => s + r.ms, 0) / results.length).toFixed(2),
      ),
      max: Number(Math.max(...results.map((r) => r.ms)).toFixed(2)),
    },
    server: {
      tallyAggregations: stats.tallyAggregations,
      cacheMisses: stats.cacheMisses,
      cacheHits: stats.cacheHits,
      cacheStampedeStarts: stats.cacheStampedeStarts,
      cacheMaxInflightPerKey: stats.cacheMaxInflightPerKey,
      cacheLoaderStarts: stats.cacheLoaderStarts,
      sqlQueries: stats.sqlQueries,
    },
    duplicateTallyEvidence:
      stats.cacheStampedeStarts > 0 || stats.tallyAggregations > 1,
  });
}

const pathOut = writeJson("stampede.json", out);
console.log(JSON.stringify({ wrote: pathOut, trials: out.trials }, null, 2));
