# 06 — ETag and Cache Isolation

## Matrix (`results/etag-isolation.json`)

**9 / 9 passed.**

| Case | Expected | Result |
|---|---|---|
| Initial without ETag | 200 + ETag | Pass |
| Matching ETag | 304 empty | Pass |
| Outdated ETag | 200 | Pass |
| Invalid ETag | 200 | Pass |
| Forced fresh | 200 (ignores INM) | Pass |
| Election switch (ITCA) | Different ETag | Pass |
| UTGSU ETag on ITCA | Not 304 | Pass |
| Live Cache-Control | `public, max-age=3…` | Pass |
| Published history | `max-age=30…` | Pass |

## Dimensions

Cache key: `app-data:v2:{electionId}:{year}:{TYPE}`.  
ETag input: `electionId`, year, status, `recordedTotalVotes`, `votingOpen`, sorted `candidateId:votes`.

## Auth / privacy

`/api/public/app-data` is **public**. No per-user payload; no session cookies required.  
Conditional requests cannot “bypass” auth because there is none on this route.  
Unpublished / non-revealed elections rely on `shouldRevealVotesToPublic` (zeros when not revealed) — flag consistency checked in correctness suite.

**N/A on this route:** logout reuse, role-scoped private tallies, polling-station-scoped public cache keys (station filter is client-side on full payload today).
