# 12 — Load Testing Plan (Phase 2+ — do not run against production)

## Preconditions

1. Isolated Postgres with **synthetic** elections/students/ballots only.  
2. `DATABASE_URL` pointed at that DB (never Neon prod).  
3. Backend `next start` production build succeeding (fix `_not-found` first).  
4. Optional local Clerk test instance / bypass hooks for non-OTP paths.  
5. Explicit operator approval.

## Tooling

- **k6** or **Artillery** for HTTP.  
- Script stubs to add under `scripts/performance/load/` in Phase 2.  
- Existing: `baseline-http-smoke.mjs` (localhost public smoke only).

## Scenarios

| ID | Scenario | Actors | Success criteria (examples) |
|---|---|---|---|
| L1 | Normal browsing | 50 VU public app-data | p95 < budget TBD after baseline |
| L2 | Election opening | 200 VU eligible-elections + signup | error rate < 1% |
| L3 | Simultaneous voting | 100–500 VU POST ballots unique keys | all 201; zero double accepts |
| L4 | Duplicate vote storm | N parallel same voter | 1×201 + (N-1)×409 |
| L5 | Live results | 500–2000 VU GET app-data | compare fresh=0 vs fresh=1 |
| L6 | Admin dashboard | 10 VU / 30s poll | connection pool healthy |
| L7 | Publish/unpublish | serialized admin ops | integrity snapshots OK |
| L8 | Spike + soak | step to peak 10m | no FD/connection leak |

## Metrics to capture

RPS, latency percentiles, DB CPU/connections, error classes, cache hit ratio (after instrumentation), Clerk errors, mobile payload bytes.

## Explicit prohibitions

- No production hosts.  
- No real student PII.  
- No OTP spam.
