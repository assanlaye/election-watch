/**
 * Removable performance counters (PERF_INSTRUMENT=1 only).
 * Phase 2C.1: single-flight metrics + resource sampling hooks.
 */

import { monitorEventLoopDelay, performance } from "perf_hooks";
import os from "os";

export type PerfSnapshot = {
  enabled: boolean;
  httpRequests: number;
  http200: number;
  http304: number;
  http429: number;
  httpOther: number;
  cacheHits: number;
  cacheMisses: number;
  cacheLoaderStarts: number;
  cacheLoaderCompletes: number;
  cacheMaxInflightPerKey: number;
  /** Legacy: concurrent loaders without coalesce (should stay ~0 after 2C.1). */
  cacheStampedeStarts: number;
  /** Waiters that joined an existing in-flight promise. */
  cacheCoalesced: number;
  /** Distinct single-flight computations started. */
  cacheSingleFlightStarts: number;
  cacheInvalidations: number;
  tallyAggregations: number;
  tallyBypassCache: number;
  sqlQueries: number;
  sqlQueryMsTotal: number;
  authQueries: number;
  etagComputeMsTotal: number;
  etagComputeCount: number;
  serializeMsTotal: number;
  serializeCount: number;
  dbWorkMsTotal: number;
  dbWorkCount: number;
  requestMsTotal: number;
  requestCount: number;
  failedComputations: number;
  resources: PerfResources | null;
  traces: PerfTrace[];
};

export type PerfResources = {
  at: string;
  rssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  externalMb: number;
  cpuUserMs: number;
  cpuSystemMs: number;
  cpuUserDeltaMs: number;
  cpuSystemDeltaMs: number;
  eventLoopDelayP50Ms: number | null;
  eventLoopDelayP99Ms: number | null;
  eventLoopDelayMaxMs: number | null;
  freeMemMb: number;
  totalMemMb: number;
  loadAvg: number[];
};

export type PerfTrace = {
  at: string;
  path: string;
  fresh: boolean;
  hadIfNoneMatch: boolean;
  status: number;
  cache: "hit" | "miss" | "bypass" | "n/a";
  tallyCalls: number;
  sqlDuring: number;
  etagMs: number;
  buildMs: number;
  serializeMs: number;
  totalMs: number;
  bodyBytes: number;
};

const MAX_TRACES = 80;

function empty(): PerfSnapshot {
  return {
    enabled: false,
    httpRequests: 0,
    http200: 0,
    http304: 0,
    http429: 0,
    httpOther: 0,
    cacheHits: 0,
    cacheMisses: 0,
    cacheLoaderStarts: 0,
    cacheLoaderCompletes: 0,
    cacheMaxInflightPerKey: 0,
    cacheStampedeStarts: 0,
    cacheCoalesced: 0,
    cacheSingleFlightStarts: 0,
    cacheInvalidations: 0,
    tallyAggregations: 0,
    tallyBypassCache: 0,
    sqlQueries: 0,
    sqlQueryMsTotal: 0,
    authQueries: 0,
    etagComputeMsTotal: 0,
    etagComputeCount: 0,
    serializeMsTotal: 0,
    serializeCount: 0,
    dbWorkMsTotal: 0,
    dbWorkCount: 0,
    requestMsTotal: 0,
    requestCount: 0,
    failedComputations: 0,
    resources: null,
    traces: [],
  };
}

let state: PerfSnapshot = empty();
const inflightByKey = new Map<string, number>();

let cpuBaseline = process.cpuUsage();
let elDelay: ReturnType<typeof monitorEventLoopDelay> | null = null;

function ensureEventLoopMonitor() {
  if (!perfEnabled()) return;
  if (elDelay) return;
  try {
    elDelay = monitorEventLoopDelay({ resolution: 20 });
    elDelay.enable();
  } catch {
    elDelay = null;
  }
}

export function perfEnabled() {
  return process.env.PERF_INSTRUMENT === "1";
}

export function perfReset() {
  state = empty();
  state.enabled = perfEnabled();
  inflightByKey.clear();
  cpuBaseline = process.cpuUsage();
  if (elDelay) {
    elDelay.reset();
  }
  ensureEventLoopMonitor();
}

export function sampleResources(): PerfResources {
  ensureEventLoopMonitor();
  const mem = process.memoryUsage();
  const cpu = process.cpuUsage(cpuBaseline);
  cpuBaseline = process.cpuUsage();
  const nsToMs = (n: number) => n / 1e6;
  return {
    at: new Date().toISOString(),
    rssMb: Number((mem.rss / 1024 / 1024).toFixed(2)),
    heapUsedMb: Number((mem.heapUsed / 1024 / 1024).toFixed(2)),
    heapTotalMb: Number((mem.heapTotal / 1024 / 1024).toFixed(2)),
    externalMb: Number((mem.external / 1024 / 1024).toFixed(2)),
    cpuUserMs: Number((cpu.user / 1000).toFixed(2)),
    cpuSystemMs: Number((cpu.system / 1000).toFixed(2)),
    cpuUserDeltaMs: Number((cpu.user / 1000).toFixed(2)),
    cpuSystemDeltaMs: Number((cpu.system / 1000).toFixed(2)),
    eventLoopDelayP50Ms: elDelay
      ? Number(nsToMs(elDelay.percentile(50)).toFixed(3))
      : null,
    eventLoopDelayP99Ms: elDelay
      ? Number(nsToMs(elDelay.percentile(99)).toFixed(3))
      : null,
    eventLoopDelayMaxMs: elDelay
      ? Number(nsToMs(elDelay.max).toFixed(3))
      : null,
    freeMemMb: Number((os.freemem() / 1024 / 1024).toFixed(1)),
    totalMemMb: Number((os.totalmem() / 1024 / 1024).toFixed(1)),
    loadAvg: os.loadavg(),
  };
}

export function perfSnapshot(): PerfSnapshot {
  return {
    ...state,
    enabled: perfEnabled(),
    resources: perfEnabled() ? sampleResources() : null,
    traces: [...state.traces],
  };
}

export function perfInc(
  key: keyof Omit<PerfSnapshot, "enabled" | "traces" | "resources">,
  by = 1,
) {
  if (!perfEnabled()) return;
  (state as Record<string, unknown>)[key] =
    (Number((state as Record<string, unknown>)[key]) || 0) + by;
}

export function perfCacheHit() {
  perfInc("cacheHits");
}

export function perfCacheMiss() {
  perfInc("cacheMisses");
}

export function perfCoalesced() {
  perfInc("cacheCoalesced");
}

export function perfSingleFlightStart() {
  perfInc("cacheSingleFlightStarts");
}

export function perfLoaderStart(key: string) {
  if (!perfEnabled()) return;
  perfInc("cacheLoaderStarts");
  const cur = (inflightByKey.get(key) || 0) + 1;
  inflightByKey.set(key, cur);
  // With single-flight this should remain 0; retained as a stampede detector.
  if (cur > 1) perfInc("cacheStampedeStarts");
  if (cur > state.cacheMaxInflightPerKey) state.cacheMaxInflightPerKey = cur;
}

export function perfLoaderEnd(key: string) {
  if (!perfEnabled()) return;
  perfInc("cacheLoaderCompletes");
  const cur = (inflightByKey.get(key) || 1) - 1;
  if (cur <= 0) inflightByKey.delete(key);
  else inflightByKey.set(key, cur);
}

export function perfAddMs(
  bucket: "etagCompute" | "serialize" | "dbWork" | "request" | "sql",
  ms: number,
) {
  if (!perfEnabled()) return;
  if (bucket === "etagCompute") {
    state.etagComputeMsTotal += ms;
    state.etagComputeCount += 1;
  } else if (bucket === "serialize") {
    state.serializeMsTotal += ms;
    state.serializeCount += 1;
  } else if (bucket === "dbWork") {
    state.dbWorkMsTotal += ms;
    state.dbWorkCount += 1;
  } else if (bucket === "sql") {
    state.sqlQueryMsTotal += ms;
  } else {
    state.requestMsTotal += ms;
    state.requestCount += 1;
  }
}

export function perfStatus(status: number) {
  if (!perfEnabled()) return;
  perfInc("httpRequests");
  if (status === 200) perfInc("http200");
  else if (status === 304) perfInc("http304");
  else if (status === 429) perfInc("http429");
  else perfInc("httpOther");
}

export function perfTrace(trace: PerfTrace) {
  if (!perfEnabled()) return;
  state.traces.push(trace);
  if (state.traces.length > MAX_TRACES) {
    state.traces.splice(0, state.traces.length - MAX_TRACES);
  }
}

let localTally = 0;
let localSql = 0;

export function perfRequestLocalBegin() {
  localTally = 0;
  localSql = 0;
}

export function perfRequestLocalTally() {
  localTally += 1;
}

export function perfRequestLocalSql() {
  localSql += 1;
}

export function perfRequestLocalSnapshot() {
  return { tallyCalls: localTally, sqlDuring: localSql };
}

/** Mark wall-clock for optional deltas (unused helpers kept for benches). */
export function perfNow() {
  return performance.now();
}
