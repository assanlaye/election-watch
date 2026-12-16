# Phase 2B.1 — Executive Summary

**Status:** Complete (verification only).  
**Decision input for:** Full acceptance of Phase 2B before any Phase 2C architecture.

## 1. Completion status

Phase 2B.1 delivered automated benches, oracle correctness tests, removable instrumentation (`PERF_INSTRUMENT=1`), and docs `00`–`11` under `docs/performance-audit/phase-2b1/`.

## 2. Measured performance improvements

| Area | Result |
|---|---|
| Bandwidth (unchanged tallies) | **−77.7%** bytes over 5×6s polls |
| Tallies/min (A staggered @10) | **74.8 → 21.1 (−72%)** |
| API median latency (A @10) | **2588 → 86 ms (−97%)** |
| 304 under steady after | Majority of polls when ETag stable |

## 3. Scorecard

See `10-performance-scorecard.md` / `results/scorecard.json`.

## 4. Correctness

**10/10** oracle checks passed. Duplicate ballots rejected. No cross-election leakage. No Phase 2B tally regressions found.

## 5. Cache stampede

**Confirmed.** 25 synchronized misses → **25** tally aggregations (`cacheStampedeStarts=24`). No single-flight today.

## 6. Database workload

304 on **warm TTL hit** skips tally + serialization.  
304 on **TTL miss** still runs aggregation (**ETag after build**).  
Prisma SQL event counter unreliable here — use tallyAggregations as proxy.

## 7. Mobile bandwidth

Measured −77.7%; extrapolated 60 min ~11.8 MB → ~2.6 MB for unchanged live polling (EXTRAPOLATED).

## 8. Propagation

Voter `fresh=1` ~**250 ms**. Other viewers ~**8 s** median. **2s target not met** without changing interval/TTL (forbidden here).

## 9. Regressions fixed in 2B.1

None in election logic. Script/instrument fixes only (AppState analyzer comments; concurrency stop logic; soft-fail instrument). No production behaviour changes beyond removable `PERF_INSTRUMENT` hooks.

## 10. Files

See final report list in chat / `scripts/performance/phase-2b1/*` + `docs/performance-audit/phase-2b1/*`.  
Temporary: `backend/.env.local` with `PERF_INSTRUMENT=1` (gitignored).

## 11. Gaps

- Native AppState device tests NOT MEASURED  
- `next start` prod mode flaky on this Windows host — benches used `next dev`  
- CPU%/DB connection gauges NOT MEASURED  
- Prisma query counter NOT RELIABLE  
- Concurrency 50–100 often saturated locally (documented stops)

## 12. Phase 2C scope recommendation

1. **P0** single-flight `cacheGetOrSet`  
2. **P1** ETag-before-rebuild / store ETag with cache entry  
3. Indexes / Redis / materialized tallies only with new evidence (see `11-phase-2c-recommendations.md`)

**Phase 2B is effective for steady unchanged polling** (latency + bandwidth + tallies/min). Stampede + miss-then-304 remain open for 2C. **STOP — no 2C implementation in this phase.**
