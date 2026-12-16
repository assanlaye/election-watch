#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { resultsDir, writeJson } from "./lib/common.mjs";

function load(name) {
  const p = path.join(resultsDir, name);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

const parts = [
  load("concurrency-results-partial-A.json"),
  load("concurrency-results-bcd.json"),
  load("concurrency-results-async.json"),
  load("concurrency-results.json"),
].filter(Boolean);

const key = (r) =>
  `${r.scenario}|${r.sync}|${r.mode}|c${r.viewers}|cycles${r.durationCycles}`;

const map = new Map();
const stops = [];
for (const part of parts) {
  for (const r of part.runs || []) {
    // Prefer runs with successful latency samples
    const prev = map.get(key(r));
    if (!prev || (r.latency?.n || 0) > (prev.latency?.n || 0)) {
      map.set(key(r), r);
    }
  }
  for (const s of part.stops || []) stops.push(s);
}

const runs = [...map.values()].sort((a, b) => {
  const sa = `${a.scenario}${a.sync}${a.mode}`.localeCompare(
    `${b.scenario}${b.sync}${b.mode}`,
  );
  if (sa !== 0) return sa;
  return a.viewers - b.viewers;
});

const out = {
  kind: "PHASE_2B1_CONCURRENCY_MERGED",
  generatedAt: new Date().toISOString(),
  sources: parts.map((p) => p.kind || p.generatedAt),
  runs,
  stops,
};
writeJson("concurrency-results.json", out);
console.log(JSON.stringify({ runs: runs.length, stops: stops.length }, null, 2));
