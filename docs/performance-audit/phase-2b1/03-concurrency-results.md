# 03 — Controlled Concurrency Results

Artifact: `results/concurrency-results.json` (merged; 65 runs).  
Poll cadence **6s**, TTL **8s**, dataset PERF-C-UTGSU 2088.  
**Before** = `fresh=1` every poll (pre-2B proxy). **After** = TTL + ETag.

Local saturation: higher concurrency / sync bursts sometimes tripped Next/webpack instability (404s). Those runs are recorded in `stops`; tables below use successful samples only. **Do not extrapolate to production capacity.**

## Scenario A — unchanged tallies (staggered)

| Viewers | Before tallies/min | After tallies/min | Change | Before median ms | After median ms | After 304s |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 14.38 | 4.7 | **−67%** | 960 | 51 | 1 |
| 5 | 56.62 | 37.49 | **−34%** | 1157 | 74 | 5 |
| 10 | 74.78 | 21.08 | **−72%** | 2588 | 86 | 10 |
| 25 | (instrument gap) | 10.04 | — | 7540 | 58 | 25 |

Body bytes fall with 304 ratio under after; before always ~19.9 KB/request.

## Scenario B — occasional changes (staggered)

| Viewers | Before tallies/min | After tallies/min | Before med ms | After med ms | After 304 |
|---:|---:|---:|---:|---:|---:|
| 1 | 18.22 | 4.85 | 227 | 43 | 1 |
| 5 | 75.62 | 16.81 | 351 | 45 | 5 |
| 10 | 108.18 | 14.41 | 601 | 51 | 10 |
| 25 | 175.05 | 15.04 | 1943 | 54 | 25 |

## Scenario C — frequent changes (staggered)

| Viewers | Before tallies/min | After tallies/min | Before med ms | After med ms | Notes |
|---:|---:|---:|---:|---:|---|
| 1 | 18.34 | 9.16 | 227 | 27 | ETag churn reduces 304s |
| 5 | 78.96 | 25.32 | 273 | 58 | more 200s than B |
| 10 | 135.72 | 21.42 | 304 | 53 | |
| 25 | 186.25 | 10.07 | 1731 | 60 | after still far fewer tallies |

## Scenario D — post-TTL aligned (staggered)

After mode shows **high cache hit ratios** after the first miss wave (e.g. ~0.82–0.92 at 10–25) but **few/no 304s** when clients omit ETags after expiry coordination in this harness — tallies/min still **much lower** than before_proxy (e.g. c25: 8.5 vs 162).

Synchronized D at 10: after tpm **65** vs before **118** (stampede still visible; see doc 04).

## Resource notes

Process-level freemem samples dropped under load (~1 GB free on a 16 GB host during peaks). CPU % / DB connection gauges: **NOT MEASURED** beyond Prisma `connection_limit=10` in the perf URL.
