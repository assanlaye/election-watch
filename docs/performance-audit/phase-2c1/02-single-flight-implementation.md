# 02 — Single-flight Implementation

## Mechanism

File: `backend/src/lib/ttlCache.ts`

| Feature | Behaviour |
|---|---|
| Hit | Return cached value |
| Miss + in-flight same generation | **Await shared promise** (coalesce) |
| Miss + no in-flight | Register promise **before** awaiting loader |
| Success | `cacheSet` only if generation unchanged |
| Failure | Reject waiters; clear in-flight; do not cache |
| `cacheDel` | Delete entries + **bump generation** for matching keys |

## Generation / vote race

Ballot cast already calls `cacheDel("app-data:")` and `cacheDel("tallies:")`.  
Bumping generation ensures an older in-flight loader cannot repopulate the cache after invalidation. Waiters of the old flight still receive that flight’s value (in-memory), but the cache stays empty/new for subsequent requests. `fresh=1` continues to bypass `cacheGetOrSet` entirely.

## Isolation

Dedup is **per cache key**. Different elections / types / tally station scopes use different keys and remain concurrent.

## Deduplication locality

**Process-local / worker-local only.** No claim of multi-instance sharing.

## Instrumentation

- `cacheSingleFlightStarts`  
- `cacheCoalesced`  
- `cacheStampedeStarts` (should stay 0 for a key)  
- `cacheInvalidations`
