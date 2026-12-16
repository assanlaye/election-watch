# 09 — Caching Analysis

## Existing mechanisms

| Layer | What | TTL / policy | Scope |
|---|---|---|---|
| Process TTL | `ttlCache` Map | tallies 4s, app-data 8s, dashboard 5s | Single Node process |
| HTTP Cache-Control | `app-data` response | live 3s / published 30–60s | Browsers/CDNs that honor it |
| Client Zustand + AsyncStorage | Student app data | Manual refresh / poll | Device |
| Prisma | None beyond driver | — | — |
| Redis / CDN tallies | **Absent** | — | — |

## Data classification → recommended strategy (advisory only)

| Class | Examples | Suggested freshness | Notes |
|---|---|---|---|
| Static | FAQ, about copy | Hours–days | CDN/static |
| Rarely changing | Closed election snapshot | Minutes–hours | Snapshot JSON already used |
| Frequently changing | Live tallies while open | 2–10s shared | Must be shared across instances |
| Real-time sensitive display | Post-cast confirmation | Immediate for actor | Keep `fresh` for actor only |
| Integrity-sensitive | Eligibility, ballot uniqueness, permissions | No stale affirmative cache | DB source of truth |
| Private | Audit logs, admin tokens | No shared public cache | Authz required |

## Finding CA-001 (P2)

Process-local cache + `fresh=1` polling = **architecture mismatch**: cache exists but live student path undermines it; multi-instance deployments multiply DB work.

## Finding CA-002 (P3)

HTTP `Cache-Control` on live app-data (3s) is weaker than app poll (6s) and ignored when clients always revalidate with fresh query param.

## Invalidation

- On cast: `cacheDel("app-data:")` + `cacheDel("tallies:")` in-process only.  
- Other instances remain stale until TTL.

## Do not cache

Votes themselves as mutable counters without atomic update strategy; permission decisions; eligible-voter “yes” without election binding.
