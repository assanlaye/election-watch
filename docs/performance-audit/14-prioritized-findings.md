# 14 — Prioritized Findings

## P0

### RT-001 — Live poll bypasses shared caches
- **Feature:** Student live results  
- **Files:** `app/src/app/(tabs)/_layout.tsx` (LiveTotalsPoller); `app/src/store/publicStore.ts` (`refreshLive` fresh:true); `backend/src/app/api/public/app-data/route.ts`  
- **Cause:** Interval refresh forces uncached tallies  
- **Evidence:** Code paths above; theoretical RPS model  
- **Impact now:** Unnecessary DB load even at modest concurrency  
- **At scale:** Dominates capacity (see SC-001)  
- **Fix direction:** Poll without `fresh`; use ETag/version; reserve fresh for post-vote  
- **Complexity:** Low–Medium · **Regression risk:** Stale totals by few seconds · **Confidence:** High  

### IN-001 / SC-001 — `connection_limit=3` vs poll fan-out
- **Files:** `backend/src/lib/prisma.ts`  
- **Cause:** Defensive pool sizing vs uncached high RPS  
- **Evidence:** Code default; theoretical req/s  
- **Fix direction:** Shared tally materialization + raise pool only with headroom; never alone  
- **Complexity:** Medium · **Risk:** DB connection exhaustion if raised blindly · **Confidence:** High  

## P1

### DB-001 — JSON explode tally cost
- **Files:** `electionLogic.ts` `aggregateLiveTallies`  
- **Fix direction:** Incremental counters / materialized view (Phase 2 design)  
- **Confidence:** High on shape; Medium on exact timings (no EXPLAIN)

### BE-001 — Double tally when station filter set
- **Files:** `admin/results/live/route.ts`  
- **Fix direction:** Single SQL with station predicate only  

### FE-001 — Production build broken (`_not-found`)
- **Evidence:** `next build` error  
- **Fix direction:** Add `not-found` page / Next config — **implementation deferred**  

### AU-003 — Clerk RTT on vote path
- **Files:** `clerkVoter.ts`, ballots route  
- **Fix direction:** Cache verified claims carefully within JWT lifetime  

### VI-001 — Broad catch maps create failures to 409
- **Files:** ballots route catch  
- **Fix direction:** Detect Prisma `P2002` only  

### BE-002 — Admin `isActive` DB hit every request
- **Files:** `auth.ts` `requireAuth`  

## P2

| ID | Title |
|---|---|
| CA-001 | Process-local cache not cluster-safe |
| FE-002 | Dual icon libraries |
| FE-003 | Multi-position donut Recharts cost |
| FE-004 | RN donut SVG remount churn |
| MB-001 | 6s full payload polling on mobile data |
| MB-002 | Heavy results JS thread |
| DB-002 | Media/PDF strings in Postgres |
| VI-002 | Station create races under parallel first votes |
| AU-001 | Admin active-user DB round-trip |

## P3

FE-005, BE-005, DB-004, AU-002, MB-003, MB-004, CA-002, VI-004 — see domain docs.
