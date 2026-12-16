# 10 — Mobile Baseline

## Web-mobile / throttled Lighthouse

**NOT MEASURED** — Chromium install failed.

## React Native / Expo

Native release profiling **NOT MEASURED** in 2A (out of recover-build critical path; requires device/EAS). Phase 1 static notes still apply (6s `fresh` polling on mobile data).

## Proxy evidence

- Large `fresh` payload ~**20 KB** JSON for PERF-C-UTGSU per poll (live-results bench).  
- At 6s interval ≈ **10 req/min/device** × 20 KB ≈ **200 KB/min/device** raw JSON alone (plus images elsewhere).
