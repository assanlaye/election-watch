# 08 — Mobile AppState and Polling Lifecycle

## Method

**STATIC_ANALYSIS** of `app/src/app/(tabs)/_layout.tsx`, `publicStore.ts`, `ballotStore.ts`.  
**NOT_MEASURED_NATIVE** — no Expo device/runtime attached in this Phase 2B.1 run.

## Findings (`results/appstate-analysis.json`)

**9 / 9 static checks passed** after comment-safe analysis.

| Behaviour | Assessment |
|---|---|
| Background / inactive skips polls | Yes (`!== "active"`) |
| Listener + interval cleaned on unmount | Yes |
| Single timer per tabs mount | Yes (`[]` deps) |
| Interval does not use `fresh: true` | Yes |
| Post-vote uses `fresh: true` | Yes |
| Immediate refresh on AppState resume | **No** — next 6s tick only |
| Poller scope | Tabs `_layout` — continues across Home/Results/etc. while signed in |

## Scenario table

See `results/appstate-analysis.json` → `scenarios` (static vs native).
