# 03 — Bundle Baseline

**Source:** production `next build` route table · `results/bundle-routes.json` · BUILD_ID `E1HNmoHJamFV1fUu33jQc`

## Shared

- First Load JS shared by all: **103 kB** (report units)  
  - `chunks/1255-…js` 46.3 kB  
  - `chunks/4bd1b696-…js` 54.2 kB  
  - other shared 2.02 kB  

## Ten heaviest UI routes (by First Load JS)

| Rank | Route | Route JS | First Load JS | Mode |
|---:|---|---:|---:|---|
| 1 | `/admin/results` | 127 kB | **266 kB** | Static ○ |
| 2 | `/admin/candidates` | 10.7 kB | 153 kB | ○ |
| 3 | `/admin/elections` | 13.1 kB | 152 kB | ○ |
| 4 | `/admin` | 6.72 kB | 145 kB | ○ |
| 5 | `/admin/parties` | 3.32 kB | 145 kB | ○ |
| 6 | `/admin/announcements` | 6.53 kB | 142 kB | ○ |
| 7 | `/admin/audit` | 5.62 kB | 141 kB | ○ |
| 8 | `/admin/publish` | 5.84 kB | 117 kB | ○ |
| 9 | `/login` | 4.27 kB | 115 kB | ○ |
| 10 | `/admin/stations` | 3.11 kB | 114 kB | ○ |

## Interpretation

- `/admin/results` alone adds ~**163 kB** above shared — consistent with **Recharts** client charting (Phase 1 FE finding; not optimised in 2A).  
- API routes show 235 B page + 103 kB shared (Next handler stubs).  
- Build report sizes ≠ gzip/brotli **network** transfer (browser transfer **NOT MEASURED** — Playwright install failed).

## Opportunities (document only)

- Dynamic import Recharts on Results.  
- Consolidate Lucide vs Phosphor (Phase 1 FE-002).  
- Do **not** implement in 2A.
