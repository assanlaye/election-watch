#!/usr/bin/env node
/**
 * Results freshness decomposition (investigation only — no architecture changes).
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  getPrisma,
  resolvePerfElection,
  sleep,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const POLL_MS = 6_000;
const TTL_MS = 8_000;
const prisma = getPrisma();
const election = await resolvePerfElection(prisma);

async function inject() {
  const candidates = await prisma.candidate.findMany({
    where: { electionId: election.id },
    select: { id: true, position: true },
  });
  const byPos = {};
  for (const c of candidates) {
    if (!byPos[c.position]) byPos[c.position] = c.id;
  }
  const station = await prisma.pollingStation.findFirst({
    where: { electionId: election.id },
    select: { id: true },
  });
  await prisma.ballot.create({
    data: {
      electionId: election.id,
      stationId: station.id,
      voterKeyHash: `perf2c1f_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      selectionsJson: JSON.stringify(byPos),
    },
  });
}

const base = await fetchAppData({
  year: "2088",
  type: "UTGSU",
  electionId: election.id,
  fresh: true,
  viewerIndex: 1,
});
const baseTotal = base.body?.data?.recordedTotalVotes ?? 0;

const trials = [];
for (let i = 0; i < 3; i++) {
  await inject();
  const target = baseTotal + i + 1;

  const tFresh0 = performance.now();
  let voterMs = null;
  for (let k = 0; k < 40; k++) {
    const r = await fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: election.id,
      fresh: true,
      viewerIndex: 10,
    });
    if ((r.body?.data?.recordedTotalVotes ?? 0) >= target) {
      voterMs = performance.now() - tFresh0;
      break;
    }
    await sleep(40);
  }

  // Other viewer: no fresh, poll every 250ms until visible (simulates waiting on TTL)
  const tOther0 = performance.now();
  let otherMs = null;
  let etag = null;
  let polls = 0;
  while (performance.now() - tOther0 < TTL_MS + POLL_MS + 5000) {
    polls += 1;
    const r = await fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: election.id,
      ifNoneMatch: etag,
      viewerIndex: 11,
    });
    if (r.etag) etag = r.etag;
    const total = r.body?.data?.recordedTotalVotes;
    // 304 means unchanged from client's view
    if (r.status === 200 && typeof total === "number" && total >= target) {
      otherMs = performance.now() - tOther0;
      break;
    }
    await sleep(250);
  }

  trials.push({
    trial: i + 1,
    voterFreshMs: voterMs != null ? Number(voterMs.toFixed(2)) : null,
    otherViewerMs: otherMs != null ? Number(otherMs.toFixed(2)) : null,
    otherPolls: polls,
  });
}

const out = {
  kind: "PHASE_2C1_FRESHNESS",
  generatedAt: new Date().toISOString(),
  pollIntervalMs: POLL_MS,
  cacheTtlMs: TTL_MS,
  expectedWorstCaseMs: POLL_MS + TTL_MS,
  components: {
    waitNextPollMs: POLL_MS,
    waitCacheExpiryMs: TTL_MS,
    forcedFreshUpdatesSharedCache: false,
    evidence:
      "aggregateLiveTallies({bypassCache:true}) returns load() without cacheSet; app-data fresh skips cacheGetOrSet",
    invalidationTriggers: [
      "cacheDel('app-data:') and cacheDel('tallies:') on ballot cast",
      "TTL expiry 8s / 4s",
    ],
  },
  singleFlightEffect:
    "Reduces expiry stampede latency spikes; does not reduce poll interval or TTL, so other-viewer worst-case bound remains ≈ poll+TTL unless invalidation+fresh path is used.",
  phase2c2Options: [
    {
      name: "Event-driven cache invalidation + optional push",
      complexity: "medium",
      bandwidth: "low if paired with 304",
      integrity: "must stay generation-aware",
    },
    {
      name: "Adaptive polling",
      complexity: "low-medium",
      bandwidth: "variable",
      integrity: "safe if read-only",
    },
    {
      name: "Revision-based conditional GET",
      complexity: "medium",
      bandwidth: "low",
      integrity: "good with monotonic revision",
    },
    {
      name: "SSE / WebSockets",
      complexity: "high",
      bandwidth: "session cost",
      integrity: "authz on channel critical",
      freeTier: "connection limits risk",
    },
  ],
  trials,
  observed: {
    voterFreshMedianMs: trials.map((t) => t.voterFreshMs).sort((a, b) => a - b)[1],
    otherWorstMs: Math.max(...trials.map((t) => t.otherViewerMs || 0)),
  },
};

await prisma.$disconnect();
writeJson("freshness.json", out);
console.log(JSON.stringify({ observed: out.observed, components: out.components }, null, 2));
