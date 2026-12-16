# 04 — Cache Stampede Analysis

## Mechanism support (code inspection)

`cacheGetOrSet` in `backend/src/lib/ttlCache.ts`:

| Mechanism | Present? |
|---|---|
| In-flight request deduplication | **No** |
| Single-flight computation | **No** |
| Per-key locking | **No** |
| Shared promise reuse | **No** |
| Refresh coordination | **No** |

On miss, every concurrent caller runs `loader()` independently.

## Empirical evidence (`results/stampede.json`)

Controlled: warm cache → sleep **>8s** → **N=25** synchronized GETs (no ETag).

| Trial | Tally aggregations | Stampede starts | Max inflight / key | Duplicate evidence |
|---:|---:|---:|---:|---|
| 1 | **25** | 24 | 25 | **Yes** |
| 2 | **25** | 24 | 25 | **Yes** |
| 3 | **25** | 24 | 25 | **Yes** |

**Conclusion:** A cache stampede exists at app-data TTL expiry under synchronized viewers. Latency spikes observed (trial 2 mean ~2.6s).

## Phase 2C recommendation (do not implement now)

Smallest fix: **single-flight / shared promise per cache key** inside `cacheGetOrSet` (in-process). Optional later: Redis/shared cache for multi-instance. Indexes/materialized tallies are separate levers.
