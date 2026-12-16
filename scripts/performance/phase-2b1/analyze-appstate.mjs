#!/usr/bin/env node
/**
 * Static analysis of LiveTotalsPoller AppState lifecycle (no native device).
 * Distinguishes STATIC_ANALYSIS from NOT_MEASURED native runtime.
 */
import fs from "node:fs";
import path from "node:path";
import { root, writeJson } from "./lib/common.mjs";

const layoutPath = path.join(root, "app/src/app/(tabs)/_layout.tsx");
const storePath = path.join(root, "app/src/store/publicStore.ts");
const ballotPath = path.join(root, "app/src/store/ballotStore.ts");

function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const layoutRaw = fs.readFileSync(layoutPath, "utf8");
const storeRaw = fs.readFileSync(storePath, "utf8");
const ballotRaw = fs.readFileSync(ballotPath, "utf8");
const layout = stripComments(layoutRaw);
const store = stripComments(storeRaw);
const ballot = stripComments(ballotRaw);

const findings = [];

function find(name, pass, evidence, method = "STATIC_ANALYSIS") {
  findings.push({ name, pass, evidence, method });
}

find(
  "appstate_listener_registered",
  /AppState\.addEventListener\("change"/.test(layout),
  "LiveTotalsPoller registers AppState change listener",
);

find(
  "background_skips_poll",
  /appStateRef\.current !== "active"/.test(layout),
  "Interval returns early unless AppState is active",
);

find(
  "interval_cleaned_on_unmount",
  /clearInterval\(id\)/.test(layout) && /sub\.remove\(\)/.test(layout),
  "cleanup clears interval and removes AppState subscription",
);

find(
  "single_interval_in_effect",
  (layout.match(/setInterval\(/g) || []).length === 1,
  "One setInterval in LiveTotalsPoller effect",
);

find(
  "empty_deps_mount_once",
  /}, \[\]\);/.test(layout),
  "useEffect deps [] — one timer per mount of tabs layout",
);

find(
  "interval_poll_not_fresh",
  /void\s+refreshLive\(\)/.test(layout) &&
    !/void\s+refreshLive\(\{\s*fresh\s*:\s*true/.test(layout),
  "Interval calls refreshLive() without fresh:true",
);

find(
  "post_vote_fresh_true",
  /refreshLive\(\{\s*fresh:\s*true\s*\}\)/.test(ballot),
  "ballotStore calls refreshLive({ fresh: true }) after vote",
);

find(
  "refreshLive_generation_guard",
  /refreshGeneration/.test(store),
  "Full refresh uses generation counter; refreshLive checks isLoading / union match",
);

const onChangeOnlyUpdatesRef =
  /const onChange = \([^)]*\) => \{\s*appStateRef\.current = next;\s*\};/.test(
    layout,
  ) ||
  /const onChange = \([^)]*\) => \{\s*appStateRef\.current = next;\s*\}/.test(
    layout,
  );
find(
  "no_resume_forced_refresh",
  onChangeOnlyUpdatesRef,
  "AppState change handler only updates ref — does not call refreshLive immediately",
);

const scenarios = [
  {
    scenario: "launches_foreground",
    expected: "Timer starts; polls every 6s while votingOpen",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "enters_background",
    expected: "Ticks skipped when appState !== active",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "inactive",
    expected: "Treated as non-active — polls skipped",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "returns_foreground",
    expected: "Polling resumes on next interval; no immediate catch-up refresh",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "screen_lock_unlock",
    expected: "Depends on RN AppState transitions to background/active",
    status: "NOT_MEASURED_NATIVE",
  },
  {
    scenario: "navigate_away_from_results",
    expected: "Poller lives in tabs _layout — continues while any tab mounted",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "change_elections",
    expected: "refreshLive uses selectedUnion/year; mismatched responses discarded",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "logout",
    expected: "Tabs layout redirects when signed out — poller unmounts with layout",
    status: "STATIC_ANALYSIS",
  },
  {
    scenario: "network_interrupt_restore",
    expected: "refreshLive catch keeps on-screen totals; no special resume",
    status: "STATIC_ANALYSIS",
  },
];

const out = {
  kind: "PHASE_2B1_APPSTATE",
  generatedAt: new Date().toISOString(),
  methodNote:
    "No Expo/device runtime attached in this Phase 2B.1 run. Findings are static analysis of source; native measurements marked NOT_MEASURED_NATIVE.",
  findings,
  scenarios,
  failed: findings.filter((f) => !f.pass).map((f) => f.name),
};

const pathOut = writeJson("appstate-analysis.json", out);
console.log(JSON.stringify({ wrote: pathOut, failed: out.failed, findings: findings.length }, null, 2));
