#!/usr/bin/env node
/**
 * Rebuild merged concurrency.json from the captured A/B summary (same run)
 * plus concurrency-C.json after accidental overwrite.
 */
import fs from "node:fs";
import path from "node:path";
import { resultsDir, writeJson } from "./lib/common.mjs";

const summaryLines = `
A_staggered_warm_c1 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=133.32 | p95=424.45 | 200=1 | 304=1 | err=0
A_staggered_warm_c5 | tpm=6.93 | sf=2 | co=0 | st=0 | sql=4 | med=469.61 | p95=743.31 | 200=5 | 304=5 | err=0
A_staggered_warm_c10 | tpm=5.72 | sf=2 | co=4 | st=0 | sql=4 | med=274.97 | p95=473.41 | 200=10 | 304=10 | err=0
A_staggered_warm_c25 | tpm=5.17 | sf=2 | co=5 | st=0 | sql=4 | med=107.31 | p95=461.62 | 200=25 | 304=25 | err=0
A_staggered_warm_c50 | tpm=3.66 | sf=2 | co=6 | st=0 | sql=4 | med=104.8 | p95=377.5 | 200=50 | 304=50 | err=0
A_staggered_warm_c100 | tpm=6.8 | sf=6 | co=14 | st=0 | sql=10 | med=114.31 | p95=422.57 | 200=100 | 304=100 | err=0
A_staggered_cold_cache_c1 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=112.14 | p95=185.03 | 200=2 | 304=0 | err=0
A_staggered_cold_cache_c5 | tpm=6.76 | sf=2 | co=4 | st=0 | sql=4 | med=608.18 | p95=1672.7 | 200=10 | 304=0 | err=0
A_staggered_cold_cache_c10 | tpm=6.27 | sf=2 | co=4 | st=0 | sql=4 | med=488.7 | p95=1137.08 | 200=20 | 304=0 | err=0
A_staggered_cold_cache_c25 | tpm=10.08 | sf=4 | co=10 | st=0 | sql=7 | med=876.12 | p95=1490.54 | 200=50 | 304=0 | err=0
A_staggered_cold_cache_c50 | tpm=3.48 | sf=2 | co=5 | st=0 | sql=4 | med=112.21 | p95=1634.91 | 200=100 | 304=0 | err=0
A_staggered_cold_cache_c100 | tpm=6.62 | sf=6 | co=23 | st=0 | sql=10 | med=116.17 | p95=1269.29 | 200=200 | 304=0 | err=0
A_synchronized_warm_c1 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=106.13 | p95=186.71 | 200=1 | 304=1 | err=0
A_synchronized_warm_c5 | tpm=8.04 | sf=2 | co=3 | st=0 | sql=4 | med=269.98 | p95=842.96 | 200=5 | 304=5 | err=0
A_synchronized_warm_c10 | tpm=6.99 | sf=2 | co=9 | st=0 | sql=4 | med=345.64 | p95=1895.09 | 200=10 | 304=10 | err=0
A_synchronized_warm_c25 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=686.71 | p95=760.82 | 200=25 | 304=25 | err=0
A_synchronized_warm_c50 | tpm=5.92 | sf=2 | co=48 | st=0 | sql=4 | med=1274.46 | p95=1762.3 | 200=50 | 304=50 | err=0
A_synchronized_warm_c100 | tpm=5.52 | sf=2 | co=99 | st=0 | sql=4 | med=2159.63 | p95=2242.18 | 200=100 | 304=100 | err=0
A_synchronized_cold_cache_c1 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=78.05 | p95=96.83 | 200=2 | 304=0 | err=0
A_synchronized_cold_cache_c5 | tpm=8.65 | sf=2 | co=4 | st=0 | sql=4 | med=225.56 | p95=628.24 | 200=10 | 304=0 | err=0
A_synchronized_cold_cache_c10 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=248.6 | p95=296.32 | 200=20 | 304=0 | err=0
A_synchronized_cold_cache_c25 | tpm=7.68 | sf=2 | co=24 | st=0 | sql=4 | med=740.65 | p95=976.92 | 200=50 | 304=0 | err=0
A_synchronized_cold_cache_c50 | tpm=6.99 | sf=2 | co=48 | st=0 | sql=4 | med=1206.65 | p95=1254.15 | 200=100 | 304=0 | err=0
A_synchronized_cold_cache_c100 | tpm=6.69 | sf=2 | co=99 | st=0 | sql=4 | med=1347.72 | p95=1546.6 | 200=200 | 304=0 | err=0
B_staggered_warm_c1 | tpm=0 | sf=0 | co=0 | st=0 | sql=1 | med=54.3 | p95=70.56 | 200=1 | 304=1 | err=0
B_staggered_warm_c5 | tpm=8.22 | sf=2 | co=3 | st=0 | sql=4 | med=84.27 | p95=369.26 | 200=5 | 304=5 | err=0
B_staggered_warm_c10 | tpm=0 | sf=0 | co=0 | st=0 | sql=0 | med=93.87 | p95=846.35 | 200=10 | 304=10 | err=0
B_staggered_warm_c25 | tpm=4.36 | sf=2 | co=6 | st=0 | sql=1 | med=534.69 | p95=1082.25 | 200=25 | 304=25 | err=0
B_staggered_warm_c50 | tpm=3.66 | sf=2 | co=7 | st=0 | sql=1 | med=111.91 | p95=427.82 | 200=50 | 304=50 | err=0
B_staggered_warm_c100 | tpm=6.82 | sf=6 | co=19 | st=0 | sql=3 | med=133.84 | p95=774.69 | 200=100 | 304=100 | err=0
B_staggered_cold_cache_c1 | tpm=0 | sf=0 | co=0 | st=0 | sql=0 | med=85.58 | p95=122.58 | 200=2 | 304=0 | err=0
B_staggered_cold_cache_c5 | tpm=5.84 | sf=2 | co=4 | st=0 | sql=1 | med=570.22 | p95=3140.71 | 200=10 | 304=0 | err=0
`.trim().split(/\n/);

function parse(line) {
  const parts = Object.fromEntries(
    line.split("|").map((p) => {
      const s = p.trim();
      const i = s.indexOf("=");
      if (i < 0) return ["name", s];
      return [s.slice(0, i), s.slice(i + 1)];
    }),
  );
  const name = parts.name;
  const m = name.match(/^(A|B|C)_(staggered|synchronized)_(warm|cold_cache|expiry)_c(\d+)$/);
  return {
    name,
    scenario: m[1],
    sync: m[2],
    phase: m[3],
    viewers: Number(m[4]),
    talliesPerMin: Number(parts.tpm),
    server: {
      cacheSingleFlightStarts: Number(parts.sf),
      cacheCoalesced: Number(parts.co),
      cacheStampedeStarts: Number(parts.st),
      sqlQueries: Number(parts.sql),
    },
    latency: { median: Number(parts.med), p95: Number(parts.p95) },
    http200: Number(parts["200"]),
    http304: Number(parts["304"]),
    errors: Number(parts.err),
    source: "rebuilt_from_run_summary",
  };
}

const rebuilt = summaryLines.map(parse);
const cPath = path.join(resultsDir, "concurrency-C.json");
const cRuns = JSON.parse(fs.readFileSync(cPath, "utf8")).runs || [];

const out = {
  kind: "PHASE_2C1_CONCURRENCY_MERGED",
  generatedAt: new Date().toISOString(),
  note: "A/B rows rebuilt from captured summary after concurrency.json overwrite by C-only re-run; C rows from concurrency-C.json full objects.",
  runs: [...rebuilt, ...cRuns],
};

writeJson("concurrency.json", out);
console.log(JSON.stringify({ runs: out.runs.length }, null, 2));
