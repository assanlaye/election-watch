#!/usr/bin/env node
/**
 * Bandwidth comparison: before_proxy (fresh=1 every poll) vs after (ETag/304).
 * Measured over N cycles @ 6s; extrapolated to 5/15/30/60 minutes.
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  sleep,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const POLL_MS = 6_000;
const year = process.env.PERF_YEAR || "2088";
const type = process.env.PERF_TYPE || "UTGSU";
const cycles = Number(process.env.PERF_BW_CYCLES || 5);

async function simulate({ mode, changeEvery = 0 }) {
  let etag = null;
  let bytesBody = 0;
  let bytesHdr = 0;
  let req = 0;
  let n200 = 0;
  let n304 = 0;
  const samples = [];

  for (let c = 0; c < cycles; c++) {
    if (c > 0) await sleep(POLL_MS);
    // changeEvery: inject nothing here — scenario labels only for docs;
    // actual change benches use concurrency script. This measures steady / etag path.
    const r = await fetchAppData({
      year,
      type,
      fresh: mode === "before_proxy",
      ifNoneMatch: mode === "after" ? etag : undefined,
      viewerIndex: mode === "before_proxy" ? 70 : 80,
    });
    if (r.etag) etag = r.etag;
    req += 1;
    bytesBody += r.bytes;
    bytesHdr += r.headersBytes;
    if (r.status === 200) n200 += 1;
    if (r.status === 304) n304 += 1;
    samples.push({ status: r.status, bytes: r.bytes, ms: r.ms });
  }

  const elapsedMin = (cycles * POLL_MS) / 60000;
  const perMin = (bytesBody + bytesHdr) / Math.max(elapsedMin, 0.0001);

  function extrapolate(minutes) {
    return {
      minutes,
      estimatedBytes: Math.round(perMin * minutes),
      estimatedMB: Number(((perMin * minutes) / (1024 * 1024)).toFixed(3)),
      estimatedRequests: Math.round((minutes * 60_000) / POLL_MS),
      kind: "EXTRAPOLATED",
    };
  }

  return {
    mode,
    changeEvery,
    measured: {
      cycles,
      elapsedMin: Number(elapsedMin.toFixed(3)),
      requests: req,
      http200: n200,
      http304: n304,
      bytesBody,
      bytesHeadersEst: bytesHdr,
      bytesTotal: bytesBody + bytesHdr,
      samples,
      kind: "MEASURED",
    },
    extrapolated: {
      m5: extrapolate(5),
      m15: extrapolate(15),
      m30: extrapolate(30),
      m60: extrapolate(60),
    },
  };
}

const before = await simulate({ mode: "before_proxy" });
const after = await simulate({ mode: "after" });

const reductionPct =
  before.measured.bytesTotal > 0
    ? Number(
        (
          (1 - after.measured.bytesTotal / before.measured.bytesTotal) *
          100
        ).toFixed(2),
      )
    : null;

const out = {
  kind: "PHASE_2B1_BANDWIDTH",
  generatedAt: new Date().toISOString(),
  pollMs: POLL_MS,
  scenario: "no_result_changes_single_viewer",
  before,
  after,
  measuredReductionPct: reductionPct,
  note: "Occasional/frequent change bandwidth captured indirectly via concurrency scenario B/C body sizes.",
};

const pathOut = writeJson("bandwidth.json", out);
console.log(JSON.stringify({ wrote: pathOut, reductionPct, beforeBytes: before.measured.bytesTotal, afterBytes: after.measured.bytesTotal }, null, 2));
