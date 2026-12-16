#!/usr/bin/env node
/**
 * HTTP stampede: N synchronized misses must yield ~1 single-flight start
 * and ~N-1 coalesces (process-local).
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

const N = Number(process.env.PERF_STAMPEDE_N || 25);
const year = "2088";
const type = "UTGSU";

const trials = [];
for (let trial = 1; trial <= 3; trial++) {
  await fetchAppData({ year, type, viewerIndex: 5000 + trial });
  await sleep(8500); // expire 8s app-data TTL
  await resetPerf();
  await sleep(30);

  const t0 = performance.now();
  const results = await Promise.all(
    Array.from({ length: N }, (_, i) =>
      fetchAppData({ year, type, viewerIndex: 5100 + trial * 100 + i }),
    ),
  );
  const wallMs = performance.now() - t0;
  const stats = await perfStats();

  const okStatuses = results.every((r) => r.status === 200 || r.status === 304);
  const singleFlights = stats.cacheSingleFlightStarts ?? null;
  const coalesced = stats.cacheCoalesced ?? null;
  const stampede = stats.cacheStampedeStarts ?? null;
  const tallies = stats.tallyAggregations ?? null;

  // app-data + tallies nested caches may each single-flight once per miss wave
  const passSingle =
    singleFlights != null && singleFlights >= 1 && singleFlights <= 4;
  const passCoalesce = coalesced != null && coalesced >= N - 4;
  const passNoStampede = stampede === 0 || stampede == null;

  trials.push({
    trial,
    N,
    wallMs: Number(wallMs.toFixed(2)),
    statuses: results.reduce((m, r) => {
      m[r.status] = (m[r.status] || 0) + 1;
      return m;
    }, {}),
    latencyMean: Number(
      (results.reduce((s, r) => s + r.ms, 0) / results.length).toFixed(2),
    ),
    server: {
      cacheSingleFlightStarts: singleFlights,
      cacheCoalesced: coalesced,
      cacheStampedeStarts: stampede,
      tallyAggregations: tallies,
      sqlQueries: stats.sqlQueries,
      sqlQueryMsTotal: stats.sqlQueryMsTotal,
      resources: stats.resources,
      dbConnections: stats.dbConnections,
    },
    pass: {
      okStatuses,
      passSingle,
      passCoalesce,
      passNoStampede,
    },
  });
}

const allPass = trials.every(
  (t) =>
    t.pass.okStatuses &&
    t.pass.passSingle &&
    t.pass.passCoalesce &&
    t.pass.passNoStampede,
);

const out = {
  kind: "PHASE_2C1_STAMPEDE_HTTP",
  generatedAt: new Date().toISOString(),
  note: "Process-local single-flight. Nested caches (app-data 8s + tallies 4s) may each start one flight.",
  trials,
  allPass,
};
writeJson("stampede-http.json", out);
console.log(JSON.stringify({ allPass, trials: trials.map((t) => t.server) }, null, 2));
process.exit(allPass ? 0 : 1);
