#!/usr/bin/env node
/**
 * Phase 2C.1 concurrency benches — cold/warm separated; scenarios A–G subset.
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  getPrisma,
  resolvePerfElection,
  resetPerf,
  perfStats,
  sleep,
  summarizeLatencies,
  writeJson,
  hostInfo,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const POLL_MS = 6_000;
const levels = (process.env.PERF_LEVELS || "1,5,10,25,50,100")
  .split(",")
  .map(Number)
  .filter(Boolean);
const cycles = Number(process.env.PERF_CYCLES || 2);
const scenarios = (process.env.PERF_SCENARIOS || "A,B,C").split(",");

const prisma = getPrisma();
const election = await resolvePerfElection(prisma);
const itca = await resolvePerfElection(prisma, {
  titlePrefix: "PERF-C-ITCA",
  type: "ITCA",
});

async function inject(tag) {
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
      voterKeyHash: `perf2c1b_${tag}_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      selectionsJson: JSON.stringify(byPos),
    },
  });
}

async function runCase({
  name,
  viewers,
  sync,
  scenario,
  phase, // cold_cache | warm | expiry
}) {
  await resetPerf();
  const etags = new Array(viewers).fill(null);
  const samples = [];
  let errors = 0;
  const started = Date.now();

  if (phase === "expiry") {
    await fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: election.id,
      viewerIndex: 7000,
    });
    await sleep(8500);
    await resetPerf();
  } else if (phase === "warm") {
    await fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: election.id,
      viewerIndex: 7001,
    });
    await sleep(50);
    await resetPerf();
  }

  const rounds = phase === "expiry" ? 1 : cycles;
  for (let cycle = 0; cycle < rounds; cycle++) {
    if (cycle > 0) await sleep(POLL_MS);
    if (scenario === "D" && cycle > 0) await inject(`d${cycle}`);
    if (scenario === "E") await inject(`e${cycle}`);

    const tasks = Array.from({ length: viewers }, (_, v) => {
      const run = async () => {
        if (sync === "staggered") await sleep(v * 100);
        try {
          if (scenario === "F" && v % 2 === 1) {
            const r = await fetchAppData({
              year: "2088",
              type: "ITCA",
              electionId: itca.id,
              viewerIndex: 8000 + v,
            });
            samples.push(r);
            if (r.status >= 400) errors += 1;
            return;
          }
          const r = await fetchAppData({
            year: "2088",
            type: "UTGSU",
            electionId: election.id,
            ifNoneMatch: phase === "warm" ? etags[v] : undefined,
            viewerIndex: 9000 + v,
          });
          if (r.etag) etags[v] = r.etag;
          samples.push(r);
          if (r.status >= 400) errors += 1;
        } catch {
          errors += 1;
        }
      };
      return run();
    });
    await Promise.all(tasks);
  }

  const stats = await perfStats();
  const elapsedSec = Math.max(0.001, (Date.now() - started) / 1000);
  const ok = samples.filter((s) => s.status === 200 || s.status === 304);
  return {
    name,
    viewers,
    sync,
    scenario,
    phase,
    elapsedSec: Number(elapsedSec.toFixed(2)),
    requests: samples.length,
    http200: samples.filter((s) => s.status === 200).length,
    http304: samples.filter((s) => s.status === 304).length,
    errors,
    latency: summarizeLatencies(ok.map((s) => s.ms)),
    server: {
      tallyAggregations: stats.tallyAggregations,
      cacheSingleFlightStarts: stats.cacheSingleFlightStarts,
      cacheCoalesced: stats.cacheCoalesced,
      cacheStampedeStarts: stats.cacheStampedeStarts,
      cacheHits: stats.cacheHits,
      cacheMisses: stats.cacheMisses,
      sqlQueries: stats.sqlQueries,
      sqlQueryMsTotal: stats.sqlQueryMsTotal,
      resources: stats.resources,
      dbConnections: stats.dbConnections,
    },
    talliesPerMin:
      stats.tallyAggregations == null
        ? null
        : Number(((stats.tallyAggregations / elapsedSec) * 60).toFixed(2)),
    sqlPerMin:
      stats.sqlQueries == null
        ? null
        : Number(((stats.sqlQueries / elapsedSec) * 60).toFixed(2)),
  };
}

const runs = [];
const host = hostInfo();

// Warm-up compile/route (excluded from reported runs)
await fetchAppData({ year: "2088", type: "UTGSU", viewerIndex: 1 });
await sleep(500);

for (const scenario of scenarios) {
  for (const sync of scenario === "C" ? ["synchronized"] : ["staggered", "synchronized"]) {
    for (const phase of scenario === "C" ? ["expiry"] : ["warm", "cold_cache"]) {
      for (const viewers of levels) {
        const name = `${scenario}_${sync}_${phase}_c${viewers}`;
        console.error(`→ ${name}`);
        try {
          const result = await runCase({
            name,
            viewers,
            sync,
            scenario,
            phase,
          });
          runs.push(result);
          if (
            result.requests >= 5 &&
            (result.errors / result.requests > 0.25 ||
              (result.latency.p95 != null && result.latency.p95 > 20000))
          ) {
            console.error("stop increase", name);
            break;
          }
        } catch (e) {
          console.error("fail", name, e);
          break;
        }
      }
    }
  }
}

await prisma.$disconnect();
const out = {
  kind: "PHASE_2C1_CONCURRENCY",
  generatedAt: new Date().toISOString(),
  host,
  pollMs: POLL_MS,
  appDataTtlMs: 8000,
  runtimeNote: process.env.PERF_RUNTIME_NOTE || "see env-metadata.json",
  runs,
};
writeJson("concurrency.json", out);
console.log(JSON.stringify({ runs: runs.length }, null, 2));
