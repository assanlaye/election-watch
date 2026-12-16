# 03 — Instrumentation Recovery

## Why Phase 2B.1 SQL counts were zero

Prisma `log: ['query']` emits to **stdout only**.  
`$on('query')` requires `log: [{ emit: 'event', level: 'query' }]`, and under Next bundling that path was still unreliable.

## Phase 2C.1 fix

1. Prisma Client Extension `$allOperations` when `PERF_INSTRUMENT=1` (recreate singleton if needed).  
2. **Explicit** SQL counter around `aggregateLiveTallies` `$queryRaw` (authoritative for tally SQL).  
3. Resource sampling: RSS/heap, `process.cpuUsage` deltas, `monitorEventLoopDelay`.  
4. DB connections via `pg_stat_activity` on the perf-instrument endpoint (no secrets).

## Validation (`results/instrumentation-validation.json`)

| Check | Result |
|---|---|
| appSqlDelta after fresh app-data | **4** (≥1 required) |
| sqlQueryMsTotal | **>0** |
| resources.rssMb | present |
| dbConnections | present (e.g. total/active/idle) |

## Disabled outside benches

All counters gated on `PERF_INSTRUMENT=1` (`.env.local` gitignored + process env).
