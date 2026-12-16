# 13 — Performance Baseline

## Run metadata

| Field | Value |
|---|---|
| Git commit | `d787a4ff6baabd3616f88819a987ff56ea4a5ce8` |
| Node | v22.23.2 |
| npm | 12.2.0 |
| Date (UTC) | 2026-12-16 |
| DB target | REMOTE_PRODUCTION_LIKE — **not used for tests** |
| Local server | Not running |
| Sample size policy | ≥30 preferred — **not achieved** for HTTP (blocked) |

## Baseline dashboard

| Area | Metric | Value | Kind |
|---|---|---|---|
| API surface | Route handlers | **39** | Measured (static inventory) |
| Live poll interval (app) | ms | **6000** | Measured (code) |
| Admin dashboard poll | ms | **30000** | Measured (code) |
| Tally cache TTL | ms | **4000** | Measured (code) |
| App-data cache TTL | ms | **8000** | Measured (code) |
| Prisma connection_limit | count | **3** (default inject) | Measured (code) |
| Live viewers 1000 → req/s | — | **166.67** | Theoretical (fresh bypass) |
| Live viewers 1000 → ideal agg/s | — | **0.125** | Theoretical (8s shared) |
| `recharts` install size | MB | **7.11** | Filesystem (not bundle) |
| `lucide-react` install size | MB | **39.15** | Filesystem |
| `@phosphor-icons/react` install size | MB | **31.5** | Filesystem |
| `next build` admin | — | **FAIL** `_not-found` | Measured |
| Public HTTP p95 | ms | **NOT MEASURED** | No localhost server |
| Lighthouse LCP | ms | **NOT MEASURED** | |
| EXPLAIN tally | — | **NOT MEASURED** | Prod DB forbidden |
| Vote cast p95 | ms | **NOT MEASURED** | |
| Clerk verify p95 | ms | **NOT MEASURED** | |

## Artifacts

- `results/api-inventory.json`  
- `results/live-poll-load-model.json`  
- `results/dependency-disk-footprint.json`  
- Scripts: `scripts/performance/*.mjs`

## Distinction

1. **Measured:** code constants, inventory counts, build failure, disk footprints, env class.  
2. **Static analysis:** query shapes, auth steps, dual libraries.  
3. **Theoretical:** viewer RPS tables.  
4. **Hypothesis:** index gaps, Clerk quotas — need Phase 2 proof.
