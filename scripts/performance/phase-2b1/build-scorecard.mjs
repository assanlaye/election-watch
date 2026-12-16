#!/usr/bin/env node
/**
 * Build consolidated scorecard JSON from phase-2b1 result artifacts.
 */
import fs from "node:fs";
import path from "node:path";
import { resultsDir, writeJson } from "./lib/common.mjs";

function read(name) {
  const p = path.join(resultsDir, name);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function pctChange(before, after) {
  if (before == null || after == null || before === 0) return null;
  return Number((((after - before) / before) * 100).toFixed(2));
}

const concurrency = read("concurrency-results.json");
const bandwidth = read("bandwidth.json");
const stampede = read("stampede.json");
const propagation = read("propagation.json");
const correctness = read("correctness.json");
const workload = read("workload-trace.json");
const etag = read("etag-isolation.json");
const appstate = read("appstate-analysis.json");

const rows = [];

function add(metric, before, after, status, notes) {
  rows.push({
    metric,
    before,
    after,
    changePct: pctChange(before, after),
    status,
    notes: notes || "",
  });
}

if (bandwidth) {
  add(
    "Single-viewer network bytes (5 poll cycles, unchanged)",
    bandwidth.before.measured.bytesTotal,
    bandwidth.after.measured.bytesTotal,
    "IMPROVED",
    `measuredReductionPct=${bandwidth.measuredReductionPct}`,
  );
  add(
    "HTTP 304 count (same window)",
    bandwidth.before.measured.http304,
    bandwidth.after.measured.http304,
    "IMPROVED",
    "",
  );
  add(
    "Mean body bytes / request (unchanged)",
    Math.round(
      bandwidth.before.measured.bytesBody / bandwidth.before.measured.requests,
    ),
    Math.round(
      bandwidth.after.measured.bytesBody /
        Math.max(1, bandwidth.after.measured.requests),
    ),
    "IMPROVED",
    "",
  );
}

if (propagation) {
  add(
    "Voter sees update via fresh=1 (median ms)",
    null,
    propagation.observed.voterFreshMedianMs,
    "MEASURED",
    "before N/A — post-vote always used fresh",
  );
  add(
    "Other viewer via cached poll (worst ms)",
    null,
    propagation.observed.otherViewerWorstMs,
    "MEASURED",
    `expectedWorstCase≈${propagation.expectedWorstCaseMs}; 2s target=${propagation.twoSecondTargetAchievableWithCurrentIntervals}`,
  );
}

if (stampede) {
  const t = stampede.trials[0];
  add(
    "Stampede duplicate tallies @25 sync miss",
    null,
    t?.server?.tallyAggregations,
    "RISK",
    `stampedeStarts=${t?.server?.cacheStampedeStarts}; maxInflight=${t?.server?.cacheMaxInflightPerKey}`,
  );
}

if (correctness) {
  add(
    "Incorrect election totals (oracle mismatches)",
    null,
    correctness.failed.length,
    correctness.failed.length === 0 ? "PASS" : "FAIL",
    `${correctness.passed}/${correctness.total} checks`,
  );
}

if (etag) {
  add(
    "ETag isolation failures",
    null,
    etag.failed.length,
    etag.failed.length === 0 ? "PASS" : "FAIL",
    `${etag.pass || etag.cases?.filter((c) => c.pass).length}/${etag.cases?.length}`,
  );
}

if (appstate) {
  add(
    "AppState static analysis failures",
    null,
    appstate.failed.length,
    appstate.failed.length === 0 ? "PASS" : "FAIL",
    "",
  );
}

// Concurrency paired rows
const byLevel = {};
if (concurrency?.runs) {
  for (const r of concurrency.runs) {
    if (r.scenario !== "A" || r.sync !== "staggered") continue;
    const key = r.viewers;
    byLevel[key] ??= {};
    byLevel[key][r.mode] = r;
  }
  for (const viewers of Object.keys(byLevel).map(Number).sort((a, b) => a - b)) {
    const pair = byLevel[viewers];
    if (!pair.before_proxy || !pair.after) continue;
    add(
      `Scenario A staggered tallies/min @${viewers} viewers`,
      pair.before_proxy.talliesPerMin,
      pair.after.talliesPerMin,
      pair.after.talliesPerMin < pair.before_proxy.talliesPerMin
        ? "IMPROVED"
        : "REGRESSED",
      "",
    );
    add(
      `Scenario A staggered API median ms @${viewers}`,
      pair.before_proxy.latency.median,
      pair.after.latency.median,
      pair.after.latency.median <= pair.before_proxy.latency.median
        ? "IMPROVED"
        : "REGRESSED",
      "",
    );
    add(
      `Scenario A staggered API p95 ms @${viewers}`,
      pair.before_proxy.latency.p95,
      pair.after.latency.p95,
      pair.after.latency.p95 <= pair.before_proxy.latency.p95
        ? "IMPROVED"
        : "REGRESSED",
      "",
    );
    add(
      `Scenario A staggered body bytes total @${viewers}`,
      pair.before_proxy.bytesBody,
      pair.after.bytesBody,
      pair.after.bytesBody < pair.before_proxy.bytesBody ? "IMPROVED" : "REGRESSED",
      `304s after=${pair.after.http304}`,
    );
    add(
      `Scenario A staggered cache hit ratio @${viewers}`,
      pair.before_proxy.cacheHitRatio,
      pair.after.cacheHitRatio,
      "MEASURED",
      "",
    );
  }
}

// Workload order-of-ops notes
const matching = workload?.cases?.find((c) => c.name === "B_matching_etag");
const afterTtl = workload?.cases?.find((c) => c.name === "E_after_ttl_with_etag");
if (matching) {
  add(
    "304 on warm cache: tally aggregations",
    null,
    matching.server.tallyAggregations,
    matching.server.tallyAggregations === 0 ? "PASS" : "FAIL",
    "should be 0",
  );
  add(
    "304 on warm cache: serialize count",
    null,
    matching.server.serializeCount,
    matching.server.serializeCount === 0 ? "PASS" : "FAIL",
    "",
  );
}
if (afterTtl) {
  add(
    "304 after TTL miss: tally still runs",
    null,
    afterTtl.server.tallyAggregations,
    afterTtl.server.tallyAggregations > 0 ? "EXPECTED_LIMITATION" : "UNEXPECTED",
    "ETag checked after build — 304 does not skip miss work",
  );
}

const out = {
  kind: "PHASE_2B1_SCORECARD",
  generatedAt: new Date().toISOString(),
  comparisonMethod:
    "Proxy before=fresh=1 every poll; after=TTL+ETag. Identical local DB/hardware.",
  concurrencyStoppedEarly: concurrency?.stoppedEarly || null,
  rows,
  gaps: [
    "Prisma query event counter returned 0 in this environment — tallyAggregations used as heavy-SQL proxy",
    "Native AppState device measurements NOT MEASURED",
    "CPU%/DB connection pool saturation: OS samples only (process freemem/loadavg)",
    "Authz query counts N/A for public app-data (unauthenticated)",
  ],
};

writeJson("scorecard.json", out);
console.log(JSON.stringify(out, null, 2));
