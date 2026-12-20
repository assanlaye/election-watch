# Evidence register

This register maps documentation claims to repository evidence. Code and current reports take priority over older narrative documents. Secrets, environment values, and student records are excluded.

Investigation date: 19 December 2026. Tests were not re-run in this phase. Pass and fail counts below are taken from written reports.

## System boundary

| Claim | Evidence | Status |
|-------|----------|--------|
| Student client is an Expo application | `app/package.json`, `app/src/app/` | Verified from source |
| IEC admin and election API are one Next.js application | `backend/package.json`, `backend/src/app/admin/`, `backend/src/app/api/` | Verified from source |
| Marketing site is a separate Next.js application | `web/package.json`, `web/src/app/` | Verified from source |
| Shared election rules live outside the clients | `shared/access.ts`, `shared/homeAssociations.ts`, `shared/partyRules.ts`, `shared/positions.ts` | Verified from source |
| Database access uses Prisma and PostgreSQL | `backend/prisma/schema.prisma`, `backend/package.json` | Verified from source |

## Stack versions declared in package manifests

| Package | Declared version | File |
|---------|------------------|------|
| Next.js, backend | `^15.5.4` | `backend/package.json` |
| Prisma | `^6.16.2` | `backend/package.json` |
| Clerk backend | `^3.28.0` | `backend/package.json` |
| jose | `^6.1.0` | `backend/package.json` |
| bcryptjs | `^3.0.2` | `backend/package.json` |
| Zod | `^4.1.11` | `backend/package.json` |
| Expo | `~57.0.25` | `app/package.json` |
| Clerk Expo | `^4.11.0` | `app/package.json` |
| Next.js, marketing site | `^15.5.4` | `web/package.json` |

Lockfile-resolved versions were not enumerated.

## Data model

| Claim | Evidence | Status |
|-------|----------|--------|
| Election status is draft, open, or closed | `ElectionStatus` in `backend/prisma/schema.prisma` | Verified |
| Publication is a separate timestamp, `resultsPublishedAt` | `Election` model | Verified |
| Schema default for `requiresEligibleVoters` is false | `backend/prisma/schema.prisma` line 95 | Verified |
| New election creation sets `requiresEligibleVoters` true | `backend/src/app/api/admin/elections/route.ts` | Verified |
| One ballot per election and voter hash | `Ballot` `@@unique([electionId, voterKeyHash])` | Verified |
| Eligible voters are unique per election and matriculation number | `EligibleVoter` unique constraint | Verified |
| No Prisma migrations directory exists | `backend/prisma/` listing | Verified. Schema changes use `db push` and SQL files |

Models present: `OrganizationUnit`, `AdminAssignment`, `AdminUser`, `Election`, `EligibleVoter`, `PartyCamp`, `Candidate`, `Announcement`, `PollingStation`, `Ballot`, `ResultsRelease`, `AuditLog`, `DevicePushToken`, `WebPushSubscription`.

## Authentication and authorisation

| Claim | Evidence | Status |
|-------|----------|--------|
| Student ballot routes require a verified voter | `requireVerifiedVoter` in `backend/src/app/api/voter/ballots/route.ts` and `backend/src/lib/voterIdentity.ts` | Verified |
| Matriculation number is not taken from the Clerk token helper | `resolveMatNumber` in `backend/src/lib/clerkVoter.ts` returns null | Verified by source inspection during the catalogue pass |
| IEC login issues an HS256 JWT | `backend/src/lib/auth.ts`, `POST /api/auth/login` | Verified by source inspection |
| Admin access is unit scoped through `AdminAssignment` | `backend/src/lib/orgAccess.ts` | Verified by source inspection |
| There is no Next.js middleware file for global auth | absence of `backend/src/middleware.ts` | Verified by the catalogue pass |
| `GET /api/auth/me` is restricted to chairman | route auth check reported by the catalogue pass | Needs a direct re-read before chapter writing |

## Election behaviour

| Claim | Evidence | Status |
|-------|----------|--------|
| Publication requires closed status | `backend/src/lib/publishResults.ts` | Verified |
| A published election rejects further ballot casts | `backend/src/app/api/voter/ballots/route.ts` | Verified |
| Unpublish is denied | `backend/src/app/api/admin/results/unpublish/route.ts` | Verified by earlier remediation work and catalogue pass |
| Public vote reveal depends on publication or the live-results flag | `shouldRevealVotesToPublic` in `backend/src/lib/electionLogic.ts` | Verified by catalogue pass |
| Live updates use polling, not sockets | `LiveTotalsPoller` in `app/src/app/(tabs)/_layout.tsx` | Verified by catalogue pass |
| Officer submission and officer management APIs return 410 | `backend/src/app/api/admin/submissions/route.ts`, `backend/src/app/api/admin/officers/route.ts` | Verified by catalogue pass |
| Home unit on ballot submission is client supplied | `homeUnit` in `backend/src/app/api/voter/ballots/route.ts` | Verified |
| Cache is process local | `backend/src/lib/ttlCache.ts` | Verified by catalogue pass |

## API size

The catalogue pass counted 40 `route.ts` files under `backend/src/app/api`. This count should be repeated when the API appendix is written.

## Security evidence

The security-audit reports and recorded test results were removed from the repository after the audit work.

## Testing and performance evidence

| Claim | Evidence | Status |
|-------|----------|--------|
| Backend phase test scripts and `backend/tests/` were removed after the local test runs | `backend/package.json` | Current repository state |
| App and web packages have no test scripts | `app/package.json`, `web/package.json` | Verified by catalogue pass |
| No CI workflow directory was found | absence of `.github/workflows` | Verified by catalogue pass |
| Doc 04 still marks functional cases Not Executed | `docs/04-testing-and-qa/main.tex` | Verified |
| Performance Phase 1 HTTP and Lighthouse measurements were not measured | `docs/performance-audit/` phase notes | Documented |
| Later performance phases used local isolated measurements | `docs/performance-audit/phase-2a/`, `phase-2b/`, `phase-2c1/` | Documented |
| Phase 2C.1 recorded a failed production `next build` on Windows and used warmed `next dev` | `docs/performance-audit/phase-2c1/00-executive-summary.md` | Verified from the report |
| No production load-test result was found | performance audit tree | Not found |

## Deployment evidence

| Claim | Evidence | Status |
|-------|----------|--------|
| Student web deployment config exists | `app/vercel.json` | Verified by catalogue pass |
| Android build profiles exist | `app/eas.json` | Verified by catalogue pass |
| `render.yaml` was not found | repository search | Not found |
| Dockerfile was not found | repository search | Not found |
| `web/vercel.json` was not found | repository search | Not found |

Public hostnames stated in project documents include `https://electionwatch.live` and `https://admin.electionwatch.live/`. Production runtime configuration was not inspected.

## Contradictions already identified

| Older source | Older claim | Current evidence |
|--------------|-------------|------------------|
| `docs/API.md` | Public live tallies while an election is open | Public reveal is gated by publication or `showLiveResultsToPublic` |
| `docs/API.md` | Expo vote screen is a local practice ballot | Student client posts to `/api/voter/ballots` |
| `docs/API.md` | Officer submissions are an active admin API | Routes return 410 |
| `docs/DOCUMENTATION_PROGRESS.md` | No automated tests; roster default false | The phase test files were later removed; new elections are created with roster gating enabled |
| `docs/10-project-document/main.tex` | Voter routes use `requireClerkVoter` and read the matriculation number from the Clerk user | Ballot routes use `requireVerifiedVoter`; the Clerk helper returns an empty matriculation number |

## Items not verified in this phase

- Production secret handling, production database triggers, and live Clerk configuration
- Current pass or fail results of any test suite
- Contents of environment files, spreadsheet voter lists, and local database files
- Whether a ballot that omits an unopposed seat is rejected by the server
- Whether Election Watch was used in any actual UTG election
