# 11 — Phase 2C Recommendations (Evidence-Based)

Do **not** implement in Phase 2B.1. Scope suggestions only.

| Recommendation | Priority | Evidence | Why |
|---|---|---|---|
| **In-flight / single-flight `cacheGetOrSet`** | **P0** | Stampede: 25 sync misses → **25** tally runs | Smallest code change; large win at TTL boundaries |
| **Move ETag check before rebuild when possible** | P1 | Workload case E: 304 after miss still tallies | Requires storing ETag with cache entry or weak pre-hash; careful with correctness |
| Query consolidation | P2 | Tally SQL already aggregated; further gains limited vs stampede | Optional EXPLAIN follow-up |
| Database indexes | P2 | Not re-measured; Phase 2A had plans | Only with new EXPLAIN on hot predicates — out of 2B.1 |
| Shared caching (Redis) | P3 | Multi-instance; single Node TTL is process-local | Needed when horizontal scale matters |
| Materialized tallies | P3 | Integrity-sensitive | Highest leverage at huge ballot counts; requires TX co-update |

## What Phase 2B already bought

- Interval polls no longer force `fresh=1` → shared 8s TTL under load.  
- Unchanged tallies → **304** + large bandwidth cut (~78% measured, steady).  
- AppState pause reduces background waste (static).  

## What Phase 2B did **not** fix

- Stampede on expiry.  
- 304-after-miss still pays for aggregation.  
- Other-viewer freshness bound by **6s + 8s** (not ≤2s).
