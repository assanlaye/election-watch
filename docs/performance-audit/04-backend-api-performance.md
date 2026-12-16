# 04 — Backend / API Performance Audit

Inventory: `results/api-inventory.json`.

## Methodology note

Endpoint latency (avg/median/p95/p99), payload sizes, and error rates are **NOT MEASURED** empirically in Phase 1:

- Remote Neon-like `DATABASE_URL` → no load testing.  
- Local server not running → smoke script not executed.  
- Script ready: `scripts/performance/baseline-http-smoke.mjs` (localhost + `ALLOW_PERF_HTTP=1` only).

Below: **static code analysis** of hot paths.

## Hot endpoints

### `GET /api/public/app-data`

| Aspect | Detail |
|---|---|
| Auth | Public + IP rate limit 120/min |
| Cache | `ttlCache` 8s key `app-data:v2:…` unless `fresh=1` |
| DB | Election lookup + optional snapshot + `aggregateLiveTallies` |
| HTTP cache | Published: max-age 30; live: max-age 3 |
| Risk | Student poller always sends `fresh=1` → cache mostly useless for live path |

### `GET /api/admin/dashboard`

| Aspect | Detail |
|---|---|
| Auth | JWT + assignments |
| Cache | 5s per election/user/hours window |
| Work | Parallel tallies + announcements count + audit 10 |
| Client poll | 30s |

### `GET /api/admin/results/live`

| Aspect | Detail |
|---|---|
| Auth | Admin scoped |
| Cache | Relies on tally TTL 4s inside `aggregateLiveTallies` |
| Work | Always `aggregateLiveTallies(all)`; **extra** pass if `stationId` set |
| Risk | Double aggregation when filtering by station |

### `POST /api/voter/ballots`

| Aspect | Detail |
|---|---|
| Auth | Clerk / mat / voterKey paths |
| DB | Parallel election+candidates+stations when id known; unique create |
| Post-success | `cacheDel` + async audit/signup |
| Integrity | Unique constraint → 409 |

## Cross-cutting backend issues

| ID | Priority | Issue |
|---|---|---|
| BE-001 | P1 | Station-filtered live results runs two full tally SQL passes |
| BE-002 | P1 | `requireAuth` hits DB on every admin request for `isActive` |
| BE-003 | P2 | Rate limits are in-process (same multi-instance weakness as TTL cache) |
| BE-004 | P2 | Large media fields risk over-fetch if `select` not narrow |
| BE-005 | P3 | CORS + JSON serialization on every public poll |

## Waterfalls observed in code

- Cast path: auth resolution may call Clerk then EligibleVoter then station create — partially parallelized for election package.  
- App-data published path may hit snapshot then still call live aggregate to fill `votesByCandidateByStation` if snapshot incomplete.

## Cold starts

Next.js route handlers + Prisma `$connect` warm attempt in `getPrisma()`. Serverless multi-instance cold starts not quantified (**NOT MEASURED**).
