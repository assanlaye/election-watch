# 04 — Concurrency Benchmarks

Artifact: `results/concurrency.json` (A/B summary + full C objects).  
Runtime: warmed `next dev` (prod build flaky — see `env-metadata.json`).  
Phases separated: **warm** vs **cold_cache** vs **expiry**.

## Before vs after synchronized expiry (primary stampede case)

| Viewers | 2B.1 tallies (stampede) | 2C.1 singleFlight | 2C.1 coalesced | 2C.1 stampedeStarts | 2C.1 tallyAggregations |
|---:|---:|---:|---:|---:|---:|
| 25 | 25 | 2 | 24 | **0** | **1** |
| 50 | — | 2 | 49 | **0** | ~1 |
| 100 | — | 2 | 99 | **0** | ~1 |

(`singleFlight=2` = app-data cache + nested tallies cache, each once.)

## Scenario A warm (staggered) — post-2C.1

| Viewers | Median ms | p95 ms | 304s | stampedeStarts |
|---:|---:|---:|---:|---:|
| 1 | 133 | 424 | 1 | 0 |
| 10 | 275 | 473 | 10 | 0 |
| 25 | 107 | 462 | 25 | 0 |
| 100 | 114 | 423 | 100 | 0 |

## Scenario A synchronized cold_cache

| Viewers | Median ms | Coalesced | stampedeStarts |
|---:|---:|---:|---:|
| 25 | 741 | 24 | 0 |
| 50 | 1207 | 48 | 0 |
| 100 | 1348 | 99 | 0 |

Compare Phase 2B.1 before_proxy A staggered @25 median **~7539 ms** → 2C.1 sync cold @25 median **~741 ms**.

## Sample sizes

Typically 2 poll cycles × N viewers (A/B); 1 wave for expiry (C). Durations recorded per run in JSON where full objects exist.
