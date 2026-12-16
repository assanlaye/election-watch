# 01 — Build Recovery (FE-001)

## Original error (Phase 1)

```
Error: Invariant: no direct app page entry found for /_not-found
```

Occurred after successful webpack compile during “Collecting page data”.

## Root cause (evidence-based)

1. **Missing App Router `not-found` page** — no `src/app/not-found.tsx` existed. Next.js 15 expects a concrete `/_not-found` entry for production builds.  
2. **Secondary blocker discovered after (1):** multiple files imported `@/lib/iconography` (`ICON_STROKE`) but the module file was **absent from the tree and git history** → `Module not found: Can't resolve '@/lib/iconography'`.

## Changes implemented (minimal)

| File | Change |
|---|---|
| `backend/src/app/not-found.tsx` | **Added** minimal 404 page linking back to `/admin` |
| `backend/src/lib/iconography.ts` | **Restored** `export const ICON_STROKE = 1.5` used by existing Lucide `strokeWidth` call sites |

No `force-dynamic` blanket, no TS/ESLint suppression changes (pre-existing `ignoreBuildErrors` in `next.config.ts` left untouched).

## Verification

- `node node_modules/next/dist/bin/next build` → **success** (38 static pages generated).  
- Route table includes `○ /_not-found`.  
- `next start -p 4010` → **Ready**.  
- Legitimate 404 path uses new page (static).

## Regression risks

- `ICON_STROKE = 1.5` may differ slightly from a lost historical value (previously uncommitted). Visual stroke weight only — no logic change.  
- 404 copy is new but does not affect authenticated routes.

## Potential follow-ups (not Phase 2A optimisations)

- Commit intentional iconography constants with design review.  
- Optional dedicated branded 404.
