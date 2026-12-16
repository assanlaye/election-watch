# 01 — Root Cause Analysis (Cache Stampede)

## Symptom (Phase 2B.1)

25 synchronized requests after TTL expiry → **25** `aggregateLiveTallies` executions (`cacheStampedeStarts=24`, `cacheMaxInflightPerKey=25`).

## Trace (live public path)

1. `GET /api/public/app-data` — rate limit only (public; no auth DB).  
2. Cache key `app-data:v2:{electionId}:{year}:{TYPE}`.  
3. On miss: `cacheGetOrSet(8s, () => buildAppData(...))`.  
4. `buildAppData` → `aggregateLiveTallies` → nested `cacheGetOrSet(tallies:v3:..., 4s, load)`.  
5. ETag computed **after** build; 304 may still follow a miss build.

## Exact defect

Pre-2C.1 `cacheGetOrSet`:

```text
miss → await loader() → cacheSet
```

No shared in-flight promise. Every concurrent miss ran its own loader.

## Reproduction baseline

Phase 2B.1 `stampede.json`: 25/25 tallies.  
Phase 2C.1 pre-fix equivalent: same code path (unit test without single-flight would still stampede).

## Scope of fix

Process-local single-flight in `ttlCache.ts` only. **Not** cross-instance / Redis.
