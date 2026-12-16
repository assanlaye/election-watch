# 09 — Mobile Bandwidth Comparison

## Measured (single viewer, unchanged tallies, 5×6s polls)

Artifact: `results/bandwidth.json`

| | Before (`fresh=1`) | After (ETag/304) |
|---|---:|---:|
| Requests | 5 | 5 |
| HTTP 200 | 5 | 1 |
| HTTP 304 | 0 | 4 |
| Body bytes | 99_575 | 19_915 |
| Header bytes (est.) | 3_295 | 3_055 |
| **Total bytes** | **102_870** | **22_970** |
| **Reduction** | | **−77.67%** |

## Extrapolated (same steady pattern; labeled EXTRAPOLATED)

| Window | Before MB | After MB |
|---|---:|---:|
| 5 min | 0.981 | 0.219 |
| 15 min | 2.943 | 0.657 |
| 30 min | 5.886 | 1.314 |
| 60 min | 11.773 | 2.628 |

## Change scenarios

Occasional/frequent change bandwidth is dominated by **200** responses after ETag invalidation; see concurrency scenario B/C body totals in `concurrency-results.json` (not extrapolated here).
