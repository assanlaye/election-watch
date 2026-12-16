# 05 — Election Integrity Tests

## Unit (`results/unit-single-flight.json`)

**10/10 passed** — including 25→1 loader, 100→1 loader, independent keys, stale overwrite prevention, failure cleanup, warm hits.

## HTTP integrity (`results/integrity-races.json`)

| Check | Pass |
|---|---|
| fresh bypasses 304 | Yes |
| ETag 304 | Yes |
| Election isolation UTGSU vs ITCA | Yes |
| Fresh sees new vote | Yes |
| Duplicate vote rejected | Yes |
| Fresh matches ballot count | Yes |

Public app-data remains unauthenticated; authz for private admin routes unchanged.
