# 09 — Live Results Baseline

## Code path (unchanged)

1. App `LiveTotalsPoller` — **6s** while `votingOpen` (`app/src/app/(tabs)/_layout.tsx`).  
2. `refreshLive()` → `fetchPublicAppData({ fresh: true })`.  
3. `GET /api/public/app-data?fresh=1` skips `cacheGetOrSet` (8s) and passes `bypassCache` into `aggregateLiveTallies` (4s TTL).  
4. Cache is **process-local** (`ttlCache` Map).  
5. Hidden-tab behaviour: interval continues while JS timer runs (RN/web) — browser Page Visibility **not** consulted in poller (**static**).

## Empirical bounded concurrency

Evidence: `results/live-results-bounded.json` against PERF-C-UTGSU (`electionId` set).

| Mode | Concurrency | OK / requests | Mean ms | Mean bytes |
|---|---:|---|---:|---:|
| fresh=1 | 1 | 10/10 | **778** | 19915 |
| fresh=1 | 5 | 50/50 | **913** | 19915 |
| fresh=1 | 10 | 0/100 | — | rate limited / failed |
| fresh=1 | 25 | 0/250 | — | rate limited / failed |
| normal | higher C | mostly 0 OK | — | same public rate limit after prior burst |

## Cache hit behaviour

- Normal `app-data` in API bench: p95 **25.7 ms**, 100/100 OK — consistent with TTL hits after warm.  
- `fresh=1`: bypass → higher latency + heavier DB; then **429** under burst.

## Projections (theoretical, not executed)

Using Phase 1 model + measured ~0.78–0.91 s fresh latency at low C on 8k-ballot election:

| Viewers @ 6s poll | Req/s | If every req is fresh DB work |
|---:|---:|---|
| 100 | 16.7 | Unsustainable vs 3-conn prod pool |
| 500 | 83.3 | Severe queueing |
| 1000 | 166.7 | Failure mode |
| 2000 | 333 | Failure mode |
| 5000 | 833 | Failure mode |

## Consistency

No tally correctness bugs asserted in 2A beyond successful 200 payloads for low concurrency. Duplicate-vote tests not re-run here.
