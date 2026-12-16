#!/usr/bin/env node
/**
 * Phase 1 — THEORETICAL live-results load model (not empirical).
 * Based on app LiveTotalsPoller interval = 6s while votingOpen,
 * admin dashboard interval = 30s, process TTL cache tallies=4s / app-data=8s.
 *
 * Output: docs/performance-audit/results/live-poll-load-model.json
 */
import fs from "node:fs";
import path from "node:path";

const APP_POLL_MS = 6_000;
const ADMIN_POLL_MS = 30_000;
const APP_DATA_TTL_MS = 8_000;
const TALLY_TTL_MS = 4_000;

const viewerCounts = [50, 100, 500, 1_000, 2_000, 5_000];

function model(viewers, { pollMs, sharedTtlMs, label }) {
  const reqPerViewerPerMin = 60_000 / pollMs;
  const reqPerSec = (viewers * reqPerViewerPerMin) / 60;
  // Ideal shared in-process cache: at most 1 loader per TTL window per instance.
  const uniqueDbAggPerSecIdeal = 1 / (sharedTtlMs / 1000);
  return {
    label,
    viewers,
    pollIntervalMs: pollMs,
    sharedCacheTtlMs: sharedTtlMs,
    requestsPerViewerPerMinute: Number(reqPerViewerPerMin.toFixed(2)),
    estimatedHttpRequestsPerSecond: Number(reqPerSec.toFixed(2)),
    estimatedHttpRequestsPerMinute: Number((reqPerSec * 60).toFixed(1)),
    // THEORETICAL — assumes one Node process and perfect cache sharing.
    theoreticalDbAggregationsPerSecond_singleInstance: Number(
      uniqueDbAggPerSecIdeal.toFixed(3),
    ),
    // Worst case if every request bypasses cache (fresh=1) or multi-instance cold.
    worstCaseDbAggregationsPerSecond: Number(reqPerSec.toFixed(2)),
    notes: [
      "refreshLive uses fresh=1 which bypasses app-data TTL and tally cache — see RT findings.",
      "Multi-instance deploys do not share process-local ttlCache.",
      "connection_limit defaults to 3 on DATABASE_URL — see SC/IN findings.",
    ],
  };
}

const scenarios = {
  studentAppWhileVotingOpen: viewerCounts.map((n) =>
    model(n, {
      pollMs: APP_POLL_MS,
      sharedTtlMs: APP_DATA_TTL_MS,
      label: "app LiveTotalsPoller",
    }),
  ),
  adminDashboard: [1, 5, 10, 25].map((n) =>
    model(n, {
      pollMs: ADMIN_POLL_MS,
      sharedTtlMs: 5_000,
      label: "admin dashboard poll",
    }),
  ),
  assumptions: {
    APP_POLL_MS,
    ADMIN_POLL_MS,
    APP_DATA_TTL_MS,
    TALLY_TTL_MS,
    sourceFiles: [
      "app/src/app/(tabs)/_layout.tsx",
      "app/src/store/publicStore.ts",
      "backend/src/app/api/public/app-data/route.ts",
      "backend/src/lib/electionLogic.ts",
      "backend/src/lib/ttlCache.ts",
      "backend/src/app/admin/page.tsx",
    ],
  },
};

const outDir = path.resolve("docs/performance-audit/results");
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, "live-poll-load-model.json"),
  JSON.stringify(
    {
      kind: "THEORETICAL_MODEL",
      generatedAt: new Date().toISOString(),
      scenarios,
    },
    null,
    2,
  ),
);
console.log("Wrote docs/performance-audit/results/live-poll-load-model.json");
