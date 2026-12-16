# Election Watch — Documentation Progress Tracker

**Last updated:** 2026-12-14  
**Status:** Complete (v1.0 documentation set built)  
**Basis:** Codebase audit of `app/`, `backend/`, `shared/`, `web/`, and existing `docs/` notes.  
**Rule:** No fabricated features, test results, or security certifications.

## Phase status

| Phase | Description | Status |
|-------|-------------|--------|
| 1 | Comprehensive codebase audit | Complete |
| 2 | Structure, progress tracker, LaTeX template | Complete |
| 3 | Requirements + Architecture (Docs 01–02) | Complete |
| 4 | Security and Integrity (Doc 03) | Complete |
| 5 | Testing and QA (Doc 04) | Complete |
| 6 | User manuals + Deployment (Docs 05–06) | Complete |
| 7 | Handover + Maintenance + Legal (Docs 07–09) | Complete |
| 8 | Diagrams, screenshots, build script | Complete (screenshots pending capture) |
| 9 | PDF compile, review, completion report | Complete |

## Document package status

| ID | Document | Source | PDF | Notes |
|----|----------|--------|-----|-------|
| 01 | Software Requirements Specification | Done | Done | `docs/pdf/EW-SRS-01-…pdf` |
| 02 | Software Design and Architecture | Done | Done | TikZ architecture + ER |
| 03 | Security and Election Integrity Report | Done | Done | Not a certification |
| 04 | Software Testing and QA Report | Done | Done | No automated suite; cases Not Executed |
| 05 | Comprehensive User Manual | Done | Done | Screenshot register; images optional |
| 06 | Deployment and Maintenance Guide | Done | Done | |
| 07 | Project Completion and Handover Report | Done | Done | Sign-off form included |
| 08 | Maintenance and Support Agreement | Done | Done | **DRAFT** legal |
| 09 | Privacy and Legal Documentation | Done | Done | **DRAFT** legal |

## Audit highlights (verified)

- **Clients:** Expo student app (`app/`), Next.js API+admin (`backend/`), marketing site (`web/`).
- **DB:** PostgreSQL via Prisma (`backend/prisma/schema.prisma`).
- **Student auth:** Clerk (`CLERK_SECRET_KEY` / `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`).
- **Admin auth:** Username/password → HS256 JWT (`JWT_SECRET`).
- **Admin roles (Prisma):** `chairman`, `unit_admin` with org-scoped `AdminAssignment`.
- **Electronic voting:** Implemented (`POST /api/voter/ballots`) with Clerk verification.
- **Physical officer vote submissions API:** Removed (HTTP 410); UI redirects to Publish.
- **Eligible-voter roster:** Schema exists; default elections use `requiresEligibleVoters=false` (deferred/optional).
- **Automated tests:** None found (no Jest/Vitest/Playwright suites).
- **CI:** No GitHub Actions; deploy via Vercel (app/web), Render (API), EAS (mobile).

## Known documentation conflicts (resolved in favour of code)

| Source | Claim | Actual (code) |
|--------|-------|---------------|
| `docs/API.md` | Live public tallies while open | Publish-gated public projection |
| Older README note | Ballot API does not verify Clerk JWT | `requireClerkVoter` on ballot routes |
| API submissions docs | Officer submissions | Endpoints return 410 Gone |

## Remaining follow-ups

- Capture synthetic UI screenshots into `assets/screenshots/` and recompile Doc 05.
- Execute manual test catalogue; update Doc 04 Actual columns.
- Legal counsel review of Docs 08–09.
