# 08 — API Baseline

**Server:** `next start` production · `http://127.0.0.1:4010` · local DB  
**Evidence:** `results/api-baseline.json`  
**Auth:** `perf_chairman` JWT (no Clerk OTP)

## Summary table

| Endpoint | n | p50 ms | p95 ms | Payload B | Notes |
|---|---:|---:|---:|---:|---|
| `GET /api/public/elections` | 50 | 14.6 | 25.6 | 1149 | OK |
| `GET /api/public/app-data` | 100 | 14.3 | 25.7 | 6679 | OK (TTL helps) |
| `GET /api/public/app-data?fresh=1` | 100 | 40.7* | 49.1* | 6679 | **90× 429** after burst |
| `GET /api/admin/dashboard` | 50 | 18.6 | 32.5 | 2874 | OK |
| `GET /api/admin/results/live` | 50 | 30.0 | 40.5 | 10969 | OK |

\*Stats computed only on successful subset (10/100) after rate limit.

## Rate limiting finding (measurement, not a change)

Public limiter `rateLimit(public:${ip}, 120, 60_000)` saturates under Phase 2A burst benches and would also throttle aggressive client polling storms. Documented in live-results section.

## Targets vs results (local)

| Target | Result | Status |
|---|---|---|
| Warm API reads p95 ≤ 300 ms | dashboard 32.5 / live 40.5 / app-data 25.7 | **PASS** (local LAN) |
| Vote submission p95 ≤ 500 ms | — | **NOT MEASURED** (write bench reserved; integrity scripts ready for later) |

Remote Neon RTT not represented in these numbers.
