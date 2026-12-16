# 09 — Performance Scorecard

| Metric | Before (2B.1) | After (2C.1) | Improvement | Status |
|---|---:|---:|---:|---|
| Sync miss tallies @25 | 25 | 1 | **−96%** | IMPROVED |
| Stampede starts @25 | 24 | 0 | **−100%** | IMPROVED |
| Coalesced @25 expiry | 0 | 24 | — | IMPROVED |
| SQL query counter | 0 (broken) | ≥1 validated | recovered | PASS |
| App CPU sampling | NOT MEASURED | measured | — | PASS |
| App memory sampling | NOT MEASURED | measured | — | PASS |
| DB connections | NOT MEASURED | measured | — | PASS |
| Incorrect totals | 0 | 0 | — | PASS |
| Duplicate accepted votes | 0 | 0 | — | PASS |
| ETag 304 | pass | pass | — | PASS |
| fresh=1 bypass | pass | pass | — | PASS |
| Other-viewer freshness bound | ~8s / ≤14s | unchanged (TTL+poll) | none expected | INVESTIGATED |
| A sync cold @25 median ms | ~7539 (fresh proxy) | ~741 | large | IMPROVED |
| Prod next build | flaky | flaky | — | GAP |

Evidence: `results/stampede-http.json`, `instrumentation-validation.json`, `concurrency.json`, `unit-single-flight.json`, `integrity-races.json`.
