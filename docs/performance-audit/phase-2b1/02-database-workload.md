# 02 — Database Workload Verification

## Order of operations (`GET /api/public/app-data`)

Instrumented code path (`backend/src/app/api/public/app-data/route.ts`):

1. **Rate limit** (`rateLimit`, in-memory; no DB).  
2. **Build / cache** — `fresh=1` → `buildAppData` bypass; else `cacheGetOrSet(8s)` → may call `aggregateLiveTallies` (4s TTL).  
3. **ETag compute** (`appDataEtag` over election + vote vector).  
4. **Conditional check** — if `If-None-Match` matches and not fresh → **304** (empty body).  
5. Else **JSON serialize** → **200**.

**Critical:** Steps 3–4 happen **after** step 2. A 304 does **not** short-circuit tally aggregation on a cache miss.

Public app-data is **unauthenticated**. There are no auth/authz DB queries on this route. Reveal gating uses `shouldRevealVotesToPublic` on already-loaded election fields.

## Measured cases (`results/workload-trace.json`)

| Case | HTTP | Tally aggregations | Cache | Serialize | Notes |
|---|---:|---:|---|---:|---|
| A initial | 200 | ≥1 | miss | yes | Full build |
| B matching ETag (warm) | **304** | **0** | hit | **0** | Ideal path |
| C wrong ETag (warm) | 200 | 0 | hit | yes | Body rebuilt from cache |
| D fresh=1 | 200 | 1 | bypass | yes | Post-vote path |
| E after TTL + matching ETag | **304** | **1** | miss then | **0** | **Tally still ran**; body skipped |

### Does 304 avoid…?

| Question | Warm TTL hit | TTL miss |
|---|---|---|
| Tally aggregation? | **Yes** | **No** |
| Unnecessary DB reads? | **Yes** (no loader) | **No** (loader runs) |
| JSON serialization? | **Yes** | **Yes** |
| Response construction cost? | Mostly (empty 304) | Body skipped; ETag + headers still set |
| Authz checks? | N/A (public) | N/A (public) |

## SQL query counter gap

`PERF_INSTRUMENT` Prisma `$on('query')` reported **0** queries in this environment despite tallies executing. Treat **`tallyAggregations`** as the heavy-SQL proxy for Phase 2B.1. Mark raw SQL counts **NOT RELIABLE** here.
