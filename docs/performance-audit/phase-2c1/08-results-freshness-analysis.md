# 08 — Results Freshness Analysis (Investigation Only)

## Why ~8263 ms other-viewer delay (Phase 2B.1)

Decomposition:

| Component | ms (approx) | Notes |
|---|---:|---|
| Polling interval | 6000 | Unchanged |
| App-data TTL | 8000 | Unchanged |
| Forced-fresh updates shared cache? | **No** | `bypassCache` returns `load()` without `cacheSet` |
| Invalidation on cast | yes | `cacheDel` prefixes |
| Tally compute | hundreds | Dataset C |
| Client wait for next poll / expiry | dominates | |

**Worst-case bound without architecture change:** ≈ poll + TTL = **14000 ms**.  
Observed ~8s is consistent with waiting primarily on **TTL refill** after invalidation/expiry while polling without `fresh=1`.

## Single-flight effect

Reduces **stampede latency spikes** at expiry; does **not** shrink the poll interval or TTL. Other-viewer freshness bound unchanged unless Phase 2C.2 adds invalidation-aware wakeups.

## Phase 2C.2 options (not implemented)

See `10-phase-2c2-recommendations.md` — event-driven invalidation, adaptive polling, revision ETags, SSE/WS tradeoffs.
