# 11 — Server Resource Baseline

## Local production server

| Item | Observation |
|---|---|
| Startup | `next start` Ready on :4010 after build |
| Idle/peak RSS / heap | **NOT MEASURED** (no continuous sampler attached) |
| Event loop delay | **NOT MEASURED** |
| Active DB connections | Pool `connection_limit=10` on local URL (perf env); production code still defaults to **3** when unset |
| Hosting cold start (Render) | **NOT MEASURED** locally |

## Notes

- Port **4000** was already occupied on the workstation; benches used **4010**.  
- Burst public requests hit in-process rate limiter (CPU saved, availability errors returned).
