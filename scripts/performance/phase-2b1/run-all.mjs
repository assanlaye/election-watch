#!/usr/bin/env node
/**
 * Orchestrate Phase 2B.1 local benches (order matters for cache state).
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeJson } from "./lib/common.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function run(script, env = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(__dirname, script)], {
      cwd: path.resolve(__dirname, "../../.."),
      env: { ...process.env, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => {
      stdout += d;
      process.stdout.write(d);
    });
    child.stderr.on("data", (d) => {
      stderr += d;
      process.stderr.write(d);
    });
    child.on("exit", (code) => {
      resolve({ script, code, stdout, stderr });
    });
    child.on("error", reject);
  });
}

if (process.env.ALLOW_PERF_HTTP !== "1") {
  console.error("Set ALLOW_PERF_HTTP=1");
  process.exit(2);
}

const steps = [
  "analyze-appstate.mjs",
  "bench-workload-trace.mjs",
  "bench-etag-isolation.mjs",
  "regress-correctness.mjs",
  "bench-stampede.mjs",
  "bench-bandwidth.mjs",
  "bench-propagation.mjs",
  // Concurrency last — longest; can stop early on saturation
  "bench-concurrency.mjs",
];

const summary = {
  kind: "PHASE_2B1_RUN_ALL",
  generatedAt: new Date().toISOString(),
  steps: [],
};

for (const script of steps) {
  console.error(`\n======== ${script} ========`);
  const env = {};
  if (script === "bench-concurrency.mjs") {
    // Keep local machine feasible: fewer cycles; include A + D; stop at 50 if needed
    env.PERF_CYCLES = process.env.PERF_CYCLES || "3";
    env.PERF_SCENARIOS = process.env.PERF_SCENARIOS || "A,D";
    env.PERF_LEVELS = process.env.PERF_LEVELS || "1,5,10,25,50,100";
  }
  const r = await run(script, env);
  summary.steps.push({ script, code: r.code });
  if (r.code !== 0 && script === "regress-correctness.mjs") {
    summary.correctnessFailed = true;
  }
}

writeJson("run-all-summary.json", summary);
console.log(JSON.stringify(summary, null, 2));
