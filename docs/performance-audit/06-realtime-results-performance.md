# 06 — Real-Time Election Results Performance

## Mechanism (implemented)

| Mechanism | Present? |
|---|---|
| HTTP polling | **Yes** |
| WebSockets | No |
| SSE | No |
| DB subscriptions | No |
| Manual pull-to-refresh | Yes (app) |

### Student app

- `LiveTotalsPoller` in `app/src/app/(tabs)/_layout.tsx`: **every 6s** while `data.votingOpen`.  
- Calls `refreshLive()` → `/api/public/app-data` with **`fresh: true`** (`publicStore.ts`).  
- Home also triggers `refreshLive` on focus-related paths.

### Admin

- Dashboard: **30s** interval (`admin/page.tsx`).  
- Publish page: **30s**.  
- Results page: loads live endpoint on filter/election change (interval depends on page effects — soft reloads via data hooks).

### Server caches intended for polling

| Cache | TTL | Bypassed by |
|---|---|---|
| `app-data:v2:*` | 8s | `fresh=1` |
| `tallies:v3:*` | 4s | `bypassCache` / fresh path |
| `dashboard:*` | 5s | TTL expiry |

## Finding RT-001 (P0)

**Student live refresh bypasses the caches that were built for polling.**

Evidence:

- `_layout.tsx` interval 6000ms.  
- `refreshLive` → `fetchPublicAppData({ fresh: true })`.  
- `app-data/route.ts`: `fresh` skips `cacheGetOrSet` and passes `bypassCache` into tallies.

**Effect:** Under N concurrent viewers, expect ~N/6 requests/sec hitting election lookup + tally SQL (worst case), not 1 shared aggregation per 4–8s.

## Theoretical load model

Source: `results/live-poll-load-model.json` (`kind: THEORETICAL_MODEL`).

| Viewers | App req/s (6s poll) | Ideal shared agg/s (8s TTL) | Worst-case agg/s (fresh bypass) |
|---|---:|---:|---:|
| 50 | 8.33 | 0.125 | 8.33 |
| 100 | 16.67 | 0.125 | 16.67 |
| 500 | 83.33 | 0.125 | 83.33 |
| 1,000 | 166.67 | 0.125 | 166.67 |
| 2,000 | 333.33 | 0.125 | 333.33 |
| 5,000 | 833.33 | 0.125 | 833.33 |

With **`connection_limit=3`**, worst-case request rates above will queue and timeout long before 1,000 viewers if each needs DB.

## Multi-instance caveat

`ttlCache` is process-local. Two Node instances ⇒ up to 2× aggregations even when `fresh` is fixed. Horizontal scale without shared cache increases DB load linearly.

## Opportunities (Phase 2+ — not implemented)

- Stop sending `fresh=1` on interval polls; reserve for post-vote.  
- ETag / `If-None-Match` or tally version counter for 304s.  
- Shared cache (Redis) or materialized `ElectionLiveTally` row updated on cast.  
- Visibility API: pause polling in background tabs.  
- SSE/WebSocket fan-out after shared compute.

## Empirical realtime metrics

Propagation delay, payload bytes/poll, memory, reconnection: **NOT MEASURED** (no local server / no synthetic viewers in Phase 1).
