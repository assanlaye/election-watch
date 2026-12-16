# Phase 1 Executive Summary — Election Watch Performance Audit

**Phase:** Discovery, auditing, and baseline measurement only (no optimisations implemented).  
**Git commit:** `d787a4ff6baabd3616f88819a987ff56ea4a5ce8`  
**Audit date (UTC):** 2026-12-16  
**Node:** v22.23.2 · **npm:** 12.2.0  
**OS:** Windows (developer workstation)

## Scope completed

- Full repository architecture discovery (backend Next.js admin+API, Expo student app, marketing `web` site).
- Route / API / workflow inventory (39 backend `route.ts` handlers catalogued).
- Static frontend / backend / database / realtime / voting / auth / caching analysis.
- Theoretical live-results capacity model.
- Audit scripts under `scripts/performance/` and sanitized results under `docs/performance-audit/results/`.

## Critical constraints observed during audit

| Constraint | Status |
|---|---|
| `DATABASE_URL` classified as **REMOTE_PRODUCTION_LIKE** (Neon-style host) | **No DB load tests, no EXPLAIN ANALYZE, no migrations** |
| Local Postgres / Docker | **Not available** on audit machine |
| Local Next server on `:4000` | **Not running** → HTTP smoke timings **NOT MEASURED** |
| `next build` (backend) | **Failed** after compile: `Invariant: no direct app page entry found for /_not-found` |

## Top findings (preview)

| ID | Priority | Title |
|---|---|---|
| RT-001 | P0 | Student `refreshLive` uses `fresh=1`, bypassing shared TTL caches every 6s |
| IN-001 | P0 | Prisma `connection_limit` default **3** — hard ceiling under concurrent polls/votes |
| DB-001 | P1 | Live tallies parse every ballot’s `selectionsJson` via `jsonb_each_text` on each cache miss |
| FE-001 | P1 | Admin results loads **Recharts + dual icon packs**; production bundle size **NOT MEASURED** (build broken) |
| BE-001 | P1 | Admin dashboard / results poll recompute tallies; multi-instance caches do not share |
| VI-001 | P1 | Duplicate vote prevention relies on unique constraint + catch-all 409 (good), but cast path has many sequential auth/DB steps |
| CA-001 | P2 | Process-local `ttlCache` only — ineffective across serverless/multi-instance |
| MB-001 | P2 | App polls every 6s while voting open — costly on mobile data |

## What “baseline” means in this report

Because production DB and local HTTP server were unsafe/unavailable, the **measurable** baseline is:

1. **Static:** architecture, query shapes, poll intervals, indexes present in Prisma schema, auth call patterns in code.
2. **Theoretical:** RPS / DB aggregation estimates for 50–5,000 live viewers (`results/live-poll-load-model.json`).
3. **Filesystem:** dependency disk footprints (`results/dependency-disk-footprint.json`) — **not** equivalent to shipped JS size.
4. **Empirical HTTP / Lighthouse / EXPLAIN / Playwright / React Profiler:** **NOT MEASURED** (documented with reasons in `13-performance-baseline.md`).

## Recommendation

Review this Phase 1 pack, then authorize **Phase 2** against an **isolated local or staging database** with synthetic data, a fixed `_not-found` build, and instrumented timing — before any production-facing optimisations.
