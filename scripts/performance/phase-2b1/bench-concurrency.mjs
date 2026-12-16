#!/usr/bin/env node
/**
 * Controlled concurrency benches at actual 6s polling cadence.
 * Modes: before_proxy (always fresh=1) vs after (TTL + ETag).
 * Scenarios A–D as specified in Phase 2B.1.
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  getPrisma,
  resetPerf,
  perfStats,
  resolvePerfElection,
  resourceSample,
  sleep,
  summarizeLatencies,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const POLL_MS = 6_000;
const year = process.env.PERF_YEAR || "2088";
const type = process.env.PERF_TYPE || "UTGSU";
const levels = (process.env.PERF_LEVELS || "1,5,10,25,50,100")
  .split(",")
  .map((x) => Number(x.trim()))
  .filter((n) => n > 0);
const cycles = Number(process.env.PERF_CYCLES || 3); // polling cycles per run
const maxLevel = Number(process.env.PERF_MAX_LEVEL || 100);

const prisma = getPrisma();
const election = await resolvePerfElection(prisma, { year, type });

/** Insert a tiny synthetic ballot bump for scenario B/C (valid unique voter). */
async function injectSyntheticBallot(tag) {
  const voterKeyHash = `perf2b1_${tag}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const candidates = await prisma.candidate.findMany({
    where: { electionId: election.id },
    select: { id: true, position: true },
    take: 20,
  });
  if (!candidates.length) throw new Error("No candidates");
  const byPos = {};
  for (const c of candidates) {
    if (!byPos[c.position]) byPos[c.position] = c.id;
  }
  const selectionsJson = JSON.stringify(byPos);
  const station = await prisma.pollingStation.findFirst({
    where: { electionId: election.id },
    select: { id: true },
  });
  if (!station) throw new Error("No polling station for synthetic ballot");
  await prisma.ballot.create({
    data: {
      electionId: election.id,
      voterKeyHash,
      selectionsJson,
      stationId: station.id,
      castAt: new Date(),
    },
  });
  return voterKeyHash;
}

async function runViewerLoop({
  viewers,
  mode, // "before_proxy" | "after"
  scenario, // A B C D
  durationCycles,
  staggerMs,
}) {
  await resetPerf();
  const started = Date.now();
  const samples = [];
  const etags = new Array(viewers).fill(null);
  let injects = 0;
  let errors = 0;

  const stopAt = started + durationCycles * POLL_MS + 500;

  async function onePoll(viewerIndex, cycle) {
    try {
      if (scenario === "C" && viewerIndex === 0 && cycle > 0) {
        await injectSyntheticBallot(`c${cycle}`);
        injects += 1;
      }
      if (scenario === "B" && viewerIndex === 0 && cycle > 0 && cycle % 2 === 0) {
        await injectSyntheticBallot(`b${cycle}`);
        injects += 1;
      }

      const fresh = mode === "before_proxy";
      const useEtag = mode === "after" && scenario !== "D";
      // Scenario D: after expiry, many viewers without etag / force miss coordination
      const ifNoneMatch =
        useEtag && etags[viewerIndex] ? etags[viewerIndex] : undefined;

      const r = await fetchAppData({
        year,
        type,
        electionId: election.id,
        fresh,
        ifNoneMatch,
        viewerIndex: viewerIndex + (mode === "before_proxy" ? 1000 : 2000),
      });
      if (r.etag) etags[viewerIndex] = r.etag;
      samples.push({
        viewerIndex,
        cycle,
        status: r.status,
        ms: r.ms,
        bytes: r.bytes,
        headersBytes: r.headersBytes,
      });
      if (r.status >= 400) errors += 1;
    } catch (e) {
      errors += 1;
      samples.push({
        viewerIndex,
        cycle,
        status: 0,
        ms: null,
        bytes: 0,
        error: String(e?.message || e),
      });
    }
  }

  for (let cycle = 0; cycle < durationCycles; cycle++) {
    if (scenario === "D" && cycle > 0) {
      // Align just after 8s app-data TTL so requests stampede a miss.
      await sleep(8200);
    } else if (cycle > 0) {
      await sleep(POLL_MS);
    }

    if (staggerMs > 0) {
      const tasks = [];
      for (let v = 0; v < viewers; v++) {
        tasks.push(
          (async () => {
            await sleep(v * staggerMs);
            await onePoll(v, cycle);
          })(),
        );
      }
      await Promise.all(tasks);
    } else {
      // Synchronized polling
      await Promise.all(
        Array.from({ length: viewers }, (_, v) => onePoll(v, cycle)),
      );
    }

    if (Date.now() > stopAt + 60_000) break; // hard safety
  }

  const stats = await perfStats();
  const elapsedSec = Math.max(0.001, (Date.now() - started) / 1000);
  const ok = samples.filter((s) => s.status === 200 || s.status === 304);
  const lat = summarizeLatencies(ok.map((s) => s.ms).filter(Boolean));
  const bytesBody = samples.reduce((s, x) => s + (x.bytes || 0), 0);
  const bytesHdr = samples.reduce((s, x) => s + (x.headersBytes || 0), 0);

  return {
    viewers,
    mode,
    scenario,
    staggerMs,
    durationCycles,
    elapsedSec: Number(elapsedSec.toFixed(2)),
    requests: samples.length,
    http200: samples.filter((s) => s.status === 200).length,
    http304: samples.filter((s) => s.status === 304).length,
    errors,
    injects,
    rps: Number((samples.length / elapsedSec).toFixed(3)),
    rpm: Number(((samples.length / elapsedSec) * 60).toFixed(2)),
    latency: lat,
    bytesBody,
    bytesHeadersEst: bytesHdr,
    bytesTotalEst: bytesBody + bytesHdr,
    meanBodyBytes: samples.length
      ? Math.round(bytesBody / samples.length)
      : 0,
    server: {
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
    },
    talliesPerMin:
      stats.tallyAggregations == null
        ? null
        : Number(((stats.tallyAggregations / elapsedSec) * 60).toFixed(2)),
    sqlPerMin:
      stats.sqlQueries == null
        ? null
        : Number(((stats.sqlQueries / elapsedSec) * 60).toFixed(2)),
    cacheHitRatio:
      stats.cacheHits != null &&
      stats.cacheMisses != null &&
      stats.cacheHits + stats.cacheMisses > 0
        ? Number(
            (
              stats.cacheHits /
              (stats.cacheHits + stats.cacheMisses)
            ).toFixed(4),
          )
        : null,
    resources: resourceSample(),
  };
}

const scenarios = (process.env.PERF_SCENARIOS || "A,B,D").split(",");
const syncModes = (
  process.env.PERF_SYNC_ONLY === "synchronized"
    ? [{ name: "synchronized", staggerMs: 0 }]
    : process.env.PERF_SYNC_ONLY === "staggered"
      ? [{ name: "staggered", staggerMs: 120 }]
      : [
          { name: "staggered", staggerMs: 120 },
          { name: "synchronized", staggerMs: 0 },
        ]
);

const out = {
  kind: "PHASE_2B1_CONCURRENCY",
  generatedAt: new Date().toISOString(),
  election,
  pollMs: POLL_MS,
  appDataTtlMs: 8000,
  comparison:
    "before_proxy = always fresh=1 (pre-2B client behaviour). after = TTL + ETag (Phase 2B).",
  note: "Proxy before/after on identical code/DB/hardware. Git parent of a9690e6 had refreshLive({fresh:true}) always.",
  runs: [],
  stoppedEarly: null,
};

// Prefer measuring Phase 2B ("after") even if fresh=1 saturates first.
for (const scenario of scenarios) {
  for (const sync of syncModes) {
    for (const mode of ["after", "before_proxy"]) {
      for (const viewers of levels) {
        if (viewers > maxLevel) continue;
        console.error(
          `→ scenario=${scenario} ${sync.name} mode=${mode} viewers=${viewers}`,
        );
        try {
          const result = await runViewerLoop({
            viewers,
            mode,
            scenario,
            durationCycles: cycles,
            staggerMs: sync.staggerMs,
          });
          result.sync = sync.name;
          out.runs.push(result);

          // Saturation guard: stop raising viewers for THIS mode only.
          // Ignore tiny samples (e.g. 2 failed requests) — require meaningful n.
          const errRate = result.errors / Math.max(1, result.requests);
          const meaningful = result.requests >= 5;
          if (
            (meaningful && errRate > 0.25) ||
            (result.latency.p95 != null && result.latency.p95 > 20_000) ||
            (result.server.http429 != null &&
              result.server.http429 > result.requests * 0.2)
          ) {
            const stop = {
              atViewers: viewers,
              scenario,
              mode,
              sync: sync.name,
              reason: "local saturation / errors / 429 / p95>15s",
              resultSummary: {
                errors: result.errors,
                http429: result.server.http429,
                p95: result.latency.p95,
              },
            };
            out.stops = out.stops || [];
            out.stops.push(stop);
            console.error("Stopping viewer increase for mode:", stop);
            break;
          }
        } catch (e) {
          out.stops = out.stops || [];
          out.stops.push({
            atViewers: viewers,
            scenario,
            mode,
            sync: sync.name,
            reason: String(e?.message || e),
          });
          break;
        }
      }
    }
  }
}

await prisma.$disconnect();
const pathOut = writeJson("concurrency-results.json", out);
console.log(JSON.stringify({ wrote: pathOut, runs: out.runs.length, stoppedEarly: out.stoppedEarly }, null, 2));
