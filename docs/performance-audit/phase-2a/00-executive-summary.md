# Phase 2A Executive Summary

**Status:** Complete for authorized measurement scope (build recovery + local baseline).  
**Git commit:** `d787a4ff6baabd3616f88819a987ff56ea4a5ce8`  
**Production BUILD_ID:** `E1HNmoHJamFV1fUu33jQc`  
**Next.js:** 15.5.28 · **Node:** v22.23.2  
**Local DB:** Portable PostgreSQL 16.4 on `127.0.0.1:55433` (isolated; not production)

## What was achieved

1. **FE-001 fixed** — production `next build` succeeds; `next start` serves on `:4010`.  
2. **Isolated local Postgres** with Prisma schema applied (`db push`, no new migrations).  
3. **Synthetic datasets A/B/C** seeded (`PERF-*` elections only).  
4. **Empirical API + EXPLAIN + bundle** baselines captured under `phase-2a/results/`.  
5. **fresh=1 behaviour** traced and measured (rate limits, latency, payload).

## What was intentionally not done

- No Phase 2B optimisations (`fresh=1` unchanged, no Redis, no indexes, no tally materialization).  
- No production DB writes.  
- Playwright Chromium / Lighthouse installs **failed (network ECONNRESET)** → browser/Lighthouse marked **NOT MEASURED**.

## Headline measured numbers (local)

| Metric | Value | Evidence |
|---|---|---|
| Heaviest UI route First Load JS | **/admin/results 266 kB** | `results/bundle-routes.json` |
| Shared First Load JS | **103 kB** | build report |
| Tally SQL A (400 ballots) | **2.5 ms** | `explain-by-dataset.json` |
| Tally SQL B (1500 ballots) | **200 ms** | same |
| Tally SQL C (8000 ballots) | **256 ms** | same |
| `GET app-data` p95 (cached path) | **25.7 ms** | `api-baseline.json` |
| `GET app-data?fresh=1` sample mean (before 429) | **~39–778 ms** depending on election size / concurrency | api + live-results JSON |
| Admin dashboard p95 | **32.5 ms** | `api-baseline.json` |
| Admin results/live p95 | **40.5 ms** | `api-baseline.json` |
| Public rate limit impact | **90/100 fresh requests → 429** in burst | `api-baseline.json` |

## Bottom line

Measurement blockers for **production build** and **local DB/API/EXPLAIN** are cleared. The data **reconfirms Phase 1 RT-001**: forced-fresh polling + JSON tally cost + in-process rate limits will dominate under concurrent viewers. Proceed to Phase 2B only after review.
