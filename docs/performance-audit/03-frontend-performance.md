# 03 — Frontend Performance Audit

## Surfaces

1. **Admin Next.js** (`backend/src/app/admin/**`) — charts, filters, forms.  
2. **Student Expo app** (`app/src/**`) — tabs, ballot, results charts (custom SVG + RN).  
3. **Marketing web** (`web/`) — lightweight; not primary election traffic.

## A. JavaScript / bundle analysis

| Measurement | Status | Evidence |
|---|---|---|
| Production admin JS sizes | **NOT MEASURED** | `next build` failed: missing `/_not-found` entry after compile (~3.3 min compile succeeded) |
| Route-level bundles | **NOT MEASURED** | blocked by build |
| Expo web/native bundle sizes | **NOT MEASURED** | no `expo export` run in Phase 1 (would pull live config; out of safe isolated scope) |
| Dependency disk footprint | **Measured (filesystem)** | `results/dependency-disk-footprint.json` |

### Static analysis — heavy / duplicate UI libraries

| Library | Risk | Notes |
|---|---|---|
| `recharts` | High on admin Results | Full charting stack on Results page |
| `lucide-react` + `@phosphor-icons/react` | Medium | Dual icon systems; Phosphor used for sidebar light icons; Lucide still on many controls |
| `jspdf` + `pdfjs-dist` | High if eagerly imported | Manifesto/PDF workflows — verify dynamic import in Phase 2 |
| Large Radix set | Medium | Many primitives installed; tree-shaking depends on import style |

**Finding FE-001:** Production bundle baseline unavailable until `_not-found` / build invariant fixed (audit-only note; fix is Phase 2 with approval).

## B. Rendering performance (static)

### Admin Results (`admin/results/page.tsx`)

- Client component with Recharts Pie/Bar, multiple `useMemo` datasets, animation keys tied to vote totals.
- Donut now maps **one card per position** when All Positions selected → large DOM + many chart instances when scrolling.
- Candidate faces / images in legends increase paint cost.

### Student Results (`app/.../results.tsx`)

- Large file (~1700+ lines) hosting RaceBars, Compare, Donut, Seats.
- Reanimated fill bars + SVG donut paths remounted on grow ticks (`key={donut-svg-${Math.round(grow*48)}}`) — intentional for web Path updates; may churn JS thread.
- Zustand store updates from 6s poll force chart re-render even when totals unchanged (no deep equality short-circuit observed).

### Admin shell

- Fixed sidebar (recent) — good for scroll; main content still full page scroll with `html { overflow-y: scroll }`.

## C. Navigation performance

| Interaction | Expected behaviour (code) | Measured |
|---|---|---|
| Admin sidebar nav | Full page navigation (Next App Router) | **NOT MEASURED** |
| Student tab switch | Expo Tabs; LiveTotalsPoller stays mounted | **NOT MEASURED** |
| Election filter change | Refetch live endpoints | **NOT MEASURED** |

## D. Assets

- Candidate photos: resolved via `/api/public/candidates/[id]/photo` or bundled fallbacks (`CandidatePhoto`).
- Camp logos: `/api/public/camps/[id]/logo`.
- Risk: logos/photos stored as `logoDataUrl` / `photoUrl` strings (often data URLs) in Postgres — large transfers when admin lists select full rows.
- Fonts: Plus Jakarta Sans via Expo Google Fonts.

## E. Web vitals

| Metric | Status |
|---|---|
| FCP/LCP/CLS/TTFB/TBT/INP | **NOT MEASURED** — no Lighthouse/Playwright run; no local server; build broken |

## Findings (frontend)

- **FE-001 (P1)** Build broken → no production bundle metrics.  
- **FE-002 (P2)** Dual icon libraries increase dependency weight.  
- **FE-003 (P2)** Multi-donut All Positions + Recharts animation cost.  
- **FE-004 (P2)** Student results SVG remount strategy may hurt low-end devices.  
- **FE-005 (P3)** Admin Results is a large client island; little RSC benefit for charts.
