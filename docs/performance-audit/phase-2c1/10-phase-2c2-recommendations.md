# 10 — Phase 2C.2 Recommendations

Do **not** implement in 2C.1.

| Option | Complexity | Bandwidth | Integrity | Free-tier fit |
|---|---|---|---|---|
| Event-driven invalidation after cast (bump revision + optional notify) | Medium | Low with 304 | High if generation-aware | Good |
| Adaptive polling (faster briefly after activity) | Low–Med | Medium | Safe read-only | Good |
| Revision-based conditional GET | Medium | Low | Strong | Good |
| SSE | High | Session cost | Authz on stream | Connection limits |
| WebSockets | High | Session cost | Authz on channel | Connection limits |
| Redis shared cache | Med–High | — | Stampede across instances | Paid/ops |
| Materialized tallies | High | — | TX co-update critical | Later |

**Suggested 2C.2 focus:** revision token written on `cacheDel` / cast, exposed in ETag or header, plus optional adaptive poll — **without** changing default TTL/interval until measured.
