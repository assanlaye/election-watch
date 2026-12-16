# Phase 2C.1 — Executive Summary

**Status:** Complete (single-flight + instrumentation recovery + verification).  
**STOP:** No Phase 2C.2 / Redis / materialized tallies / TTL or poll changes.

## Headline

| Finding | Before (2B.1) | After (2C.1) |
|---|---|---|
| Sync miss tallies @25 | **25** | **1** |
| Coalesced waiters @25 | 0 | **24** |
| Stampede starts | 24 | **0** |
| SQL counters | unreliable 0 | **validated (>0)** |
| CPU / mem / DB conns | NOT MEASURED | **captured** |

## Acceptance

- Overlapping misses share one computation per key/generation/process: **PASS**  
- Independent keys concurrent: **PASS** (unit)  
- Stale in-flight cannot overwrite after `cacheDel`: **PASS**  
- Failed computations clean up: **PASS**  
- ETag/304 + fresh=1 preserved: **PASS**  
- Oracle / duplicate integrity: **PASS**  
- Prod `next build`: **FAILED on Windows** (documented); benches used warmed `next dev` with cold/warm phases separated  

## Deliverables

`docs/performance-audit/phase-2c1/00–10` + `scripts/performance/phase-2c1/*` + `results/*`.
