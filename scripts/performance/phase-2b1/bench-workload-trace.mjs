#!/usr/bin/env node
/**
 * Trace order-of-operations for app-data: cache vs fresh vs 304.
 * Proves whether 304 skips aggregation / serialization.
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

function slimClient(client) {
  return {
    status: client.status,
    ms: client.ms,
    bytes: client.bytes,
    etag: client.etag,
    cacheControl: client.cacheControl,
    headersBytes: client.headersBytes,
    recordedTotalVotes: client.body?.data?.recordedTotalVotes ?? null,
    electionId: client.body?.data?.electionId ?? null,
  };
}

function slimServer(stats) {
  return {
    tallyAggregations: stats.tallyAggregations,
    tallyBypassCache: stats.tallyBypassCache,
    sqlQueries: stats.sqlQueries,
    cacheHits: stats.cacheHits,
    cacheMisses: stats.cacheMisses,
    cacheStampedeStarts: stats.cacheStampedeStarts,
    cacheMaxInflightPerKey: stats.cacheMaxInflightPerKey,
    serializeCount: stats.serializeCount,
    http200: stats.http200,
    http304: stats.http304,
    http429: stats.http429,
    etagComputeCount: stats.etagComputeCount,
    etagComputeMsTotal: stats.etagComputeMsTotal,
    serializeMsTotal: stats.serializeMsTotal,
    dbWorkMsTotal: stats.dbWorkMsTotal,
  };
}

async function runCase(name, fn) {
  await resetPerf();
  await sleep(50);
  const client = await fn();
  await sleep(100);
  const stats = await perfStats();
  return {
    name,
    client: slimClient(client),
    server: slimServer(stats),
    traces: (stats.traces || []).slice(-3),
  };
}

const out = {
  kind: "PHASE_2B1_WORKLOAD_TRACE",
  generatedAt: new Date().toISOString(),
  note:
    "ETag is computed after buildAppData/cacheGetOrSet. 304 avoids body serialization but not prior build work on cache miss.",
  cases: [],
};

// 1) Cold-ish normal (no etag)
out.cases.push(
  await runCase("A_initial_no_etag", async () => {
    // Wait past app-data TTL (8s) so next is a miss if prior benches ran.
    await sleep(8500);
    return fetchAppData({ year, type, viewerIndex: 1 });
  }),
);

// 2) Immediate repeat with matching etag → expect 304 + cache hit
const etag = out.cases[0].client.etag;
out.cases.push(
  await runCase("B_matching_etag", async () =>
    fetchAppData({ year, type, ifNoneMatch: etag, viewerIndex: 2 }),
  ),
);

// 3) Wrong etag while warm cache
out.cases.push(
  await runCase("C_wrong_etag_warm", async () =>
    fetchAppData({
      year,
      type,
      ifNoneMatch: 'W/"deadbeef"',
      viewerIndex: 3,
    }),
  ),
);

// 4) fresh=1 bypass
out.cases.push(
  await runCase("D_fresh_bypass", async () =>
    fetchAppData({ year, type, fresh: true, viewerIndex: 4 }),
  ),
);

// 5) After TTL expiry with matching etag — still builds then may 304
out.cases.push(
  await runCase("E_after_ttl_with_etag", async () => {
    await sleep(8500);
    return fetchAppData({
      year,
      type,
      ifNoneMatch: etag,
      viewerIndex: 5,
    });
  }),
);

const pathOut = writeJson("workload-trace.json", out);
console.log(JSON.stringify({ wrote: pathOut, summary: out.cases.map((c) => ({
  name: c.name,
  status: c.client.status,
  clientMs: Number(c.client.ms.toFixed(2)),
  bodyBytes: c.client.bytes,
  tallyAggregations: c.server.tallyAggregations,
  sqlQueries: c.server.sqlQueries,
  cacheHits: c.server.cacheHits,
  cacheMisses: c.server.cacheMisses,
  http304: c.server.http304,
  http200: c.server.http200,
  serializeCount: c.server.serializeCount,
  traces: (c.traces || []).slice(-2),
})) }, null, 2));
