# 15 — Optimisation Roadmap (Proposed — not started)

Phase 1 stops here. Below is the **recommended** sequence after your review.

## Phase 2A — Measurement unlock (low risk)

**Findings:** FE-001, baseline gaps  
**Work:** Fix `_not-found` build; stand up local/staging DB; run smoke + Lighthouse + EXPLAIN  
**Outcomes:** Real p95s, bundle sizes, query plans  
**Rollback:** Revert not-found commit  

## Phase 2B — Live results correctness-preserving efficiency (highest leverage) ✅ done

**Findings:** RT-001, CA-001, SC-001, MB-001  
**Work:** Remove `fresh=1` from interval poll; ETag/304; AppState pause; CORS expose  
**Outcomes:** Orders-of-magnitude fewer tally SQL executions under load  
**Tests:** ETag smoke 200→304; `fresh=1` still bypasses — see `phase-2b/00-live-poll-cache-fix.md`  
**Rollback:** Revert poller/`refreshLive`/`app-data` ETag commit  

## Phase 2B.1 — Verification / correctness / regression ✅ done

**Work:** Before/after proxy benches, workload traces, concurrency A–D, stampede, oracle correctness, ETag isolation, propagation, AppState static analysis, bandwidth, scorecard  
**Evidence:** `docs/performance-audit/phase-2b1/` + `scripts/performance/phase-2b1/`  
**Gate:** Steady-state improvements confirmed; stampede + miss-then-304 documented before 2C  

## Phase 2C.1 — Single-flight + instrumentation ✅ done

**Work:** Process-local `cacheGetOrSet` single-flight + generation-aware `cacheDel`; SQL/CPU/mem/DB-conn instrumentation recovery  
**Evidence:** `docs/performance-audit/phase-2c1/` — 25 sync misses → 1 tally  
**Not included:** Redis, materialized tallies, TTL/poll changes  

## Phase 2C — Shared tally / freshness architecture (later)

**Findings:** DB-001, IN-001, BE-001 + freshness bound (~8s)  
**Work:** Optional revision wakeups / adaptive poll / Redis / materialized tallies (separate authorizations)  
**Outcomes:** Stable p95 under 500–2k viewers; sub-TTL freshness if approved  
**Risk:** Integrity — must update counters in same TX as ballot insert  
**Rollback:** Fall back to SQL aggregate  

## Phase 2D — API/auth trimming

**Findings:** BE-002, AU-003, VI-001  
**Work:** Narrow Prisma selects; tighten 409 handling; careful Clerk claim reuse  
**Tests:** Authz regression suite  

## Phase 2E — Frontend weight

**Findings:** FE-002–004, MB-002  
**Work:** Dynamic import Recharts; consolidate icons; reduce SVG remounts  
**Tests:** Visual chart regression  

## Phase 2F — Media architecture

**Findings:** DB-002, SC-002  
**Work:** Object storage for photos/PDFs; DB stores URLs only  
**Risk:** Migration of existing data URLs  

## Quick wins vs high-risk

| Quick wins | High-risk / architectural |
|---|---|
| Stop fresh on interval poll | Materialized tallies |
| P2002-specific catch | Connection pool changes |
| Dynamic import charts | Media migration |
| Fix not-found build | Multi-instance shared cache |

## Acceptance themes

- Election integrity unchanged (unique ballots, org scope).  
- Measurable drop in DB aggregations per minute at fixed viewer count.  
- Documented p95 budgets for cast + app-data.  
- No paid infra required for early phases (optional Redis later).
