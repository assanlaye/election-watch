#!/usr/bin/env node
/**
 * Post-vote / post-ballot freshness: fresh=1 path vs normal TTL polling.
 * Uses direct DB ballot insert (synthetic) + measured visibility delays.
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
const election = await resolvePerfElection(prisma, {
  year: "2088",
  type: "UTGSU",
});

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
  if (!station) throw new Error("No polling station for propagation ballot");
  const voterKeyHash = `perf_prop_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const t0 = performance.now();
  await prisma.ballot.create({
    data: {
      electionId: election.id,
      voterKeyHash,
      selectionsJson: JSON.stringify(byPos),
      stationId: station.id,
      castAt: new Date(),
    },
  });
  return { voterKeyHash, castMs: performance.now() - t0 };
}

async function waitUntilBallotCount(minCount, { fresh, timeoutMs }) {
  const t0 = performance.now();
  let etag = null;
  while (performance.now() - t0 < timeoutMs) {
    const r = await fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: election.id,
      fresh,
      ifNoneMatch: fresh ? undefined : etag,
      viewerIndex: fresh ? 101 : 102,
    });
    if (r.etag) etag = r.etag;
    const total = r.body?.data?.recordedTotalVotes;
    if (typeof total === "number" && total >= minCount) {
      return {
        ms: performance.now() - t0,
        status: r.status,
        total,
        polls: true,
      };
    }
    await sleep(fresh ? 50 : 250);
  }
  return { ms: null, timedOut: true };
}

// Baseline
const base = await fetchAppData({
  year: "2088",
  type: "UTGSU",
  electionId: election.id,
  fresh: true,
  viewerIndex: 100,
});
const baseTotal = base.body?.data?.recordedTotalVotes ?? 0;

const trials = [];
for (let i = 0; i < 3; i++) {
  const { castMs } = await inject();
  const target = baseTotal + i + 1;

  const voterFresh = await waitUntilBallotCount(target, {
    fresh: true,
    timeoutMs: 10_000,
  });
  // Other viewers on normal poll (no fresh) — worst case ~ TTL + poll
  const otherCached = await waitUntilBallotCount(target, {
    fresh: false,
    timeoutMs: TTL_MS + POLL_MS + 5_000,
  });

  trials.push({
    trial: i + 1,
    castMs: Number(castMs.toFixed(2)),
    voterSeesViaFreshMs: voterFresh.ms != null ? Number(voterFresh.ms.toFixed(2)) : null,
    otherSeesViaCachedPollMs:
      otherCached.ms != null ? Number(otherCached.ms.toFixed(2)) : null,
    voterFresh,
    otherCached,
  });
}

const otherDelays = trials
  .map((t) => t.otherSeesViaCachedPollMs)
  .filter((x) => x != null);

const out = {
  kind: "PHASE_2B1_PROPAGATION",
  generatedAt: new Date().toISOString(),
  pollIntervalMs: POLL_MS,
  cacheTtlMs: TTL_MS,
  expectedWorstCaseMs: POLL_MS + TTL_MS,
  twoSecondTargetAchievableWithCurrentIntervals: false,
  twoSecondRationale:
    "Polling interval is 6s and app-data TTL is 8s; without changing either, other viewers cannot be guaranteed <2s freshness under normal polling. Post-vote fresh=1 can be sub-second for the casting client.",
  baseTotal,
  trials,
  observed: {
    voterFreshMedianMs: otherDelays.length
      ? trials.map((t) => t.voterSeesViaFreshMs).sort((a, b) => a - b)[
          Math.floor(trials.length / 2)
        ]
      : null,
    otherViewerWorstMs: otherDelays.length ? Math.max(...otherDelays) : null,
    otherViewerMedianMs: otherDelays.length
      ? otherDelays.slice().sort((a, b) => a - b)[Math.floor(otherDelays.length / 2)]
      : null,
  },
};

await prisma.$disconnect();
const pathOut = writeJson("propagation.json", out);
console.log(JSON.stringify({ wrote: pathOut, observed: out.observed, twoSecond: out.twoSecondTargetAchievableWithCurrentIntervals }, null, 2));
