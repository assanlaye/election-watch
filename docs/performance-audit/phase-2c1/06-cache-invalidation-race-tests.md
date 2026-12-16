# 06 — Cache Invalidation Race Tests

## Scenario

1. Slow in-flight computation starts for key `tallies:e1`.  
2. `cacheDel("tallies:")` simulates post-vote invalidation (generation bump).  
3. New computation starts and completes with newer totals.  
4. Old computation finishes afterward.

## Expected / observed (unit)

| Assertion | Result |
|---|---|
| Cache holds **new** generation value | Pass |
| Old promise still resolves for its waiters | Pass |
| Two loaders ran (old + new) | Pass |
| Old loader did **not** overwrite cache | Pass |

## HTTP

Vote inject + overlapping polls + `fresh=1` sees incremented totals (`integrity-races.json` J_*).

## Failure cleanup

Rejected loader clears in-flight; subsequent request retries successfully (unit K_*).
