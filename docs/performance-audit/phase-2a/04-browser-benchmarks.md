# 04 — Browser Benchmarks

## Status: PARTIAL / NOT MEASURED (lab browser automation)

### Attempted

- Added `scripts/performance/phase-2a/bench-playwright-smoke.mjs`  
- `playwright@1.49.1` package present  
- `npx playwright install chromium` → **ECONNRESET** (network)

### Therefore

| Item | Status |
|---|---|
| Cold/warm FCP/LCP/CLS via Playwright CDP | **NOT MEASURED** |
| 30-iteration critical workflows | **NOT MEASURED** |
| Authenticated dashboard navigation timings | **NOT MEASURED** |
| Console error harvest | **NOT MEASURED** |

### What is available instead

- Production build succeeded and server ran on `:4010`.  
- Manual verification possible: open `http://127.0.0.1:4010/login`.  
- API-level timings substitute for server contribution to TTFB (`08-api-baseline.md`).

### Reproduce later

```bat
cd backend
npx playwright install chromium
set ALLOW_PERF_HTTP=1
set BASE_URL=http://127.0.0.1:4010
node ../scripts/performance/phase-2a/bench-playwright-smoke.mjs
```
