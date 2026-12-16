# 13 — Recommended Next Steps (Phase 2B scope)

Do **not** start until you approve. Suggested 2B (from Phase 1 roadmap + 2A evidence):

1. **Stop using `fresh=1` on interval polls** (keep for post-cast) — highest leverage; behaviour change but correctness-preserving if TTL ≤ few seconds.  
2. **ETag / tally version** for 304s.  
3. **Visibility-aware pause** when app backgrounded.  
4. Design **transactional incremental tallies** or shared cache (multi-instance).  
5. Dynamic import Recharts on `/admin/results`.  
6. Re-run Playwright/Lighthouse once Chromium install works.  
7. Vote cast write-bench + duplicate storm on local DB.

## Reproduce Phase 2A quickly

See scripts under `scripts/performance/phase-2a/` and env `results/local-db.env` (gitignored).
