# 07 — Results Propagation

## Implementation

- Interval: `refreshLive()` (TTL + ETag).  
- Post-vote: `refreshLive({ fresh: true })` in `ballotStore`.  
- Server: `fresh=1` bypasses app-data 8s cache and tally 4s cache.

## Measured (`results/propagation.json`)

Synthetic ballot inserts (valid unique `voterKeyHash`) on PERF-C-UTGSU.

| Metric | Value |
|---|---|
| Poll interval | 6000 ms |
| App-data TTL | 8000 ms |
| Expected worst-case (other viewers) | ≈ **14000 ms** |
| Voter via `fresh=1` (median) | **~250 ms** |
| Other via cached poll (median) | **~8165 ms** |
| Other via cached poll (worst) | **~8263 ms** |

## Two-second target

**Not achievable** for *other* viewers under current interval + TTL without changing those constants (explicitly out of scope).  
Casting client with `fresh: true` **can** see updates in well under 2s locally.
