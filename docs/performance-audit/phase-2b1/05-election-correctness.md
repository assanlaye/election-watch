# 05 — Election Results Correctness

## Oracle

Independent SQL over `Ballot.selectionsJson` via `jsonb_each_text` (`scripts/performance/phase-2b1/regress-correctness.mjs`).  
**Not** comparing only fresh vs cached API responses.

## Results (`results/correctness.json`)

**10 / 10 passed.**

| Check | Pass |
|---|---|
| Fresh API candidate votes = oracle | Yes |
| Cached API candidate votes = oracle | Yes |
| Ballot count matches oracle | Yes |
| Station breakdown present | Yes |
| Successful synthetic vote increments oracle | Yes |
| Vote visible with `fresh=1` | Yes |
| Duplicate `(electionId, voterKeyHash)` rejected | Yes |
| No cross-election leakage (UTGSU inject ≠ ITCA) | Yes |
| Percentages reasonable or absent | Yes |
| Live reveal flag consistent | Yes |

## Operations coverage notes

| Operation | How covered |
|---|---|
| Successful vote | Direct ballot insert + oracle/API |
| Duplicate vote | Unique constraint rejection |
| Ineligible / Clerk ballot API | **Not re-hit** in this slice (integrity uniqueness covered at DB) |
| Results submit/approve/publish | **Not exercised** (would mutate admin workflows); reveal flag checked |
| Election closure / switch | Isolation via ITCA vs UTGSU fetch |

No Phase 2B regressions found in tallies vs oracle.
