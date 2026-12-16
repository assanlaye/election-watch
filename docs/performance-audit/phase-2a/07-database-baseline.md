# 07 — Database Baseline

**DB:** local PostgreSQL 16.4 · isolated · synthetic PERF data only  
**Tooling:** `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)` via Prisma `$queryRawUnsafe`

## Tally query scaling (`jsonb_each_text` aggregate)

Evidence: `results/explain-by-dataset.json`

| Dataset election | Ballots | Execution ms | Planning ms |
|---|---:|---:|---:|
| PERF-A-UTGSU | 400 | **2.5** | 1.2 |
| PERF-B-UTGSU-2090 | 1500 | **199.9** | 0.4 |
| PERF-C-UTGSU | 8000 | **255.9** | 0.4 |

## Index usage (sample)

`count_ballots_by_election` used **Index Only Scan** on `Ballot_electionId_stationId_castAt_idx` (2000 rows HIST) — see `explain-analyze.json`.

Tally path reads ballot JSON payloads then aggregates — cost grows with ballot count (Phase 1 DB-001 confirmed empirically).

## Not done in 2A

- No new indexes  
- No schema migrations  
- No production EXPLAIN  

## Observations for Phase 2B (not implemented)

- At 8k ballots, **~256 ms** single aggregation on a quiet local machine already exceeds the “common DB read p95 ≤ 50 ms” engineering target.  
- Concurrent `fresh=1` multiplies this work.
