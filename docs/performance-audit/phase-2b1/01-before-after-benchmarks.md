# 01 — Before / After Benchmarks

## Method

| Item | Value |
|---|---|
| Hardware | Same Windows host throughout |
| Database | Portable Postgres 16.4 `@127.0.0.1:55433` / `election_watch_perf` |
| Dataset | PERF-C-UTGSU 2088 (~8k ballots) unless noted |
| Build mode | `next dev -p 4010` with `PERF_INSTRUMENT=1` (prod `next build` flaky on this host) |
| Poll interval | **6_000 ms** (unchanged) |
| App-data TTL | **8_000 ms** (unchanged) |
| Tally TTL | **4_000 ms** (unchanged) |

### Before definition (proxy)

Pre-Phase-2B client (`9ef8676`): `refreshLive` always sent `fresh: true`.  
**Proxy:** every simulated poll uses `?fresh=1`.

### After definition

Phase 2B (`a9690e6`+): interval polls omit `fresh`; send `If-None-Match` when an ETag is known.

### Git worktree

Not used. Proxy comparison keeps **identical** server binary, DB, and network. Documented as **proxy before/after**, not a second checkout.

## Primary measured deltas

| Area | Result artifact |
|---|---|
| Workload / 304 semantics | `results/workload-trace.json` |
| Concurrency A–D | `results/concurrency-results.json` |
| Bandwidth | `results/bandwidth.json` (**−77.67%** bytes, unchanged results, 5 cycles) |
| Stampede | `results/stampede.json` |
| Propagation | `results/propagation.json` |

## Environment differences vs production

- Local trust auth Postgres; `connection_limit=10` in perf URL (prod often 3).  
- Dev server (not `next start`).  
- Synthetic IPs via `X-Forwarded-For` to avoid single-bucket rate limits.  
- Instrumentation endpoint enabled only with `PERF_INSTRUMENT=1`.
