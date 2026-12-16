# 12 — Performance Budget Scorecard

Targets from Phase 2A charter (engineering comparison only).

| Metric | Baseline | Target | Status | Evidence |
|---|---|---|---|---|
| Production build | Success BUILD_ID `E1HNmoHJamFV1fUu33jQc` | Builds cleanly | **PASS** | build log / route table |
| LCP | NOT MEASURED | ≤ 2.5 s | **NOT MEASURED** | Playwright/Lighthouse blocked |
| CLS | NOT MEASURED | ≤ 0.1 | **NOT MEASURED** | |
| TTFB (API proxy) | app-data p95 25.7 ms local | ≤ 800 ms | **PASS*** | api-baseline.json |
| TBT | NOT MEASURED | ≤ 200 ms | **NOT MEASURED** | |
| Scripted interaction | NOT MEASURED | ≤ 200 ms | **NOT MEASURED** | |
| Warm dashboard API p95 | 32.5 ms | ≤ 300 ms | **PASS*** | api-baseline.json |
| Warm API reads p95 | 25–40 ms local | ≤ 300 ms | **PASS*** | |
| Vote submit p95 | NOT MEASURED | ≤ 500 ms | **NOT MEASURED** | |
| Common DB read p95 | tally 2.5–256 ms by size | ≤ 50 ms | **FAIL** for B/C tally | explain-by-dataset.json |
| Live results propagation | fresh mean 778–913 ms (low C) | ≤ 2 s | **PASS** at C≤5 local; **FAIL** under rate limit | live-results-bounded.json |
| Zero duplicate votes | unique constraint intact | zero dupes | **PASS** (schema/code; no load retest) | schema + cast route |
| Auth regressions | login works for perf user | none | **PASS** | api bench login |

\*Local loopback only — not representative of Neon/Virginia RTT.
