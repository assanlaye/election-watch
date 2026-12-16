# 07 — Resource Utilization

Gated on `PERF_INSTRUMENT=1`. Sampled from the **application process** via `/api/public/perf-instrument`.

## Captured metrics

| Metric | Source | Example (stampede trial) |
|---|---|---|
| RSS / heap | `process.memoryUsage()` | ~426–565 MB RSS |
| CPU user/system delta | `process.cpuUsage()` | tens–hundreds ms per window |
| Event-loop delay p50/p99/max | `monitorEventLoopDelay` | p50 ~22–32 ms; spikes under load |
| DB connections total/active/idle | `pg_stat_activity` | typically 1–3 on local |

## Notes

- Windows `os.loadavg()` often zeros — not used as primary CPU signal.  
- Bench client process is separate; figures are app-side.  
- Peak connections remain low with single-flight (fewer parallel tallies).
