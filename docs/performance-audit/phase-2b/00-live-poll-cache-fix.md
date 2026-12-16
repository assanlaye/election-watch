# Phase 2B — Live poll cache fix (RT-001)

**Status:** Implemented (correctness-preserving).  
**Git context:** follows Phase 2A baseline.

## Changes

| Area | Change |
|---|---|
| Interval poller | `refreshLive()` **without** `fresh` (uses 8s server TTL) |
| Post-vote | `refreshLive({ fresh: true })` still bypasses TTL |
| Background | `AppState` — skip polls when not `active` |
| Conditional GET | Client sends `If-None-Match`; API returns **304** + `ETag` when tallies unchanged |

## Files

- `app/src/app/(tabs)/_layout.tsx`
- `app/src/store/publicStore.ts`
- `app/src/store/ballotStore.ts`
- `app/src/lib/api.ts`
- `backend/src/app/api/public/app-data/route.ts`
- `backend/src/lib/cors.ts` (`If-None-Match` allow + `ETag` expose)

## Expected impact

- Concurrent viewers share in-process TTL work instead of forcing a DB aggregation every 6s each.
- Unchanged tallies can short-circuit with 304 (less JSON bandwidth).
- Backgrounded apps stop polling.

## Not in this slice

- Redis / multi-instance shared cache  
- Materialized tallies  
- Recharts dynamic import  
- Index changes  

## Validation

1. Vote → totals update immediately (`fresh: true`).  
2. Idle open election → polls continue; Network tab should **not** show `fresh=1` on the interval.  
3. Background the app → polls pause; foreground → resume.  
4. Repeat poll with same totals → `304` when ETag matches.

### Smoke (local, 2026-12-16)

Against `next dev :4010` + portable Postgres `:55433` (dataset C UTGSU 2088):

| Case | Result |
|---|---|
| Initial GET | **200** + `ETag` + ~20 KB body |
| Same `If-None-Match` | **304**, body empty, `ETag` echoed |
| `fresh=1` + matching ETag | **200** (bypass) |
| Wrong ETag | **200** full body |
| OPTIONS / Origin GET | `Allow-Headers` includes `If-None-Match`; `Expose-Headers` includes `ETag` |

Artifact: `phase-2b/results/etag-smoke.json`.

**Note:** Full `next build` / `next start` was flaky on this Windows host (worker exit / `_ssgManifest` ENOENT after a clean `.next`). ETag/CORS behaviour was verified under `next dev`; re-run prod build when the environment is stable.
