# 11 — Scalability and Capacity Planning

## Synthetic dataset sizes (planning only — not loaded)

Evaluate designs against 1k / 5k / 10k / 25k / 50k students, multiple elections, associations, positions, historical years.

## Hard limits evidenced in code / config

| Limit | Evidence | Implication |
|---|---|---|
| Prisma `connection_limit=3` | `backend/src/lib/prisma.ts` | Concurrent DB ops tiny; queue under poll storms |
| In-process rate limits | `rateLimit` usage | Not cluster-safe |
| In-process TTL cache | `ttlCache.ts` | Not cluster-safe |
| Neon/Render remote DB | env classification | RTT + pool constraints |
| Clerk API | vote/auth paths | External quota/latency (**NOT VERIFIED** against current Clerk plan docs in this run) |

## Theoretical capacity sketch (live results)

See `06-realtime-results-performance.md` tables.  
At 1,000 viewers × 6s poll ≈ **167 req/s** worst-case DB-bound if caches bypassed — incompatible with 3 DB connections without extreme queuing.

## Election open / close spikes

- Open: signup + eligibility + first ballot station creates.  
- Close / publish: snapshot JSON write + public switch to published cache policy.  
- Announcement push fan-out: Expo + WebPush token tables — fan-out cost scales with devices (**NOT MEASURED**).

## Free-tier / infra

Official Neon/Render/Clerk quotas were **not** re-fetched in this session → mark as **VERIFY IN PHASE 2** against current vendor docs rather than assumed numbers.

## Finding SC-001 (P0)

Architecture as deployed (3 connections + uncached 6s polls) is **unlikely to survive** multi-hundred concurrent live viewers without change.

## Finding SC-002 (P1)

Media-in-DB and large snapshot strings increase storage/backup and row read costs as history grows.
