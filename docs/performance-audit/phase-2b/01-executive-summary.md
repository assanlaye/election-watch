# Phase 2B — Executive summary

**Status:** Complete (correctness-preserving live-poll efficiency).  
**Scope:** RT-001 interval `fresh=1` removal, ETag/304, AppState pause, CORS for conditional GETs.  
**Out of scope:** Redis, materialized tallies, indexes, Recharts dynamic import (later phases).

## Delivered

| Item | Evidence |
|---|---|
| Interval polls use TTL (no `fresh=1`) | `LiveTotalsPoller` → `refreshLive()` |
| Post-vote still bypasses cache | `ballotStore` → `refreshLive({ fresh: true })` |
| Background pause | `AppState` gate in `_layout.tsx` |
| Conditional GET | `app-data` ETag + 304; client `If-None-Match` |
| CORS | Allow `If-None-Match`; expose `ETag` |

## Measured

See `results/etag-smoke.json` — 200 → 304 → empty body; `fresh=1` still forces 200.

## Next (not started)

Phase **2C** shared tally computation — only with explicit authorization (integrity-sensitive).
