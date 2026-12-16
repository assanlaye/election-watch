# 05 — Database Performance Audit

## Environment safety

- `DATABASE_URL` classified **REMOTE_PRODUCTION_LIKE**.  
- **No** `EXPLAIN` / `EXPLAIN ANALYZE` / data mutation / migration executed.  
- Local Postgres/Docker **unavailable**.  
- All findings are **schema + query-shape analysis** unless noted.

## Schema highlights (`prisma/schema.prisma`)

### Helpful indexes (present)

| Model | Index / unique | Purpose |
|---|---|---|
| `Ballot` | `@@unique([electionId, voterKeyHash])` | Duplicate vote prevention |
| `Ballot` | `@@index([electionId, stationId, castAt])` | Station/time filters |
| `Election` | `@@index([type, year])`, `[status, updatedAt]`, `[organizationUnitId]` | Lookup |
| `Candidate` | `@@index([electionId, position])` | Ballot/results grouping |
| `EligibleVoter` | `@@unique([electionId, matNumber])` | Gated voting |
| `AuditLog` | multiple including `[unitCode, createdAt]` | Admin audit |

### Potential gaps (hypothesis — validate with EXPLAIN in Phase 2)

| ID | Priority | Hypothesis |
|---|---|---|
| DB-001 | P1 | Live tally SQL filters `Ballot` by `electionId` (+ optional station/since) then `jsonb_each_text(selectionsJson)` — CPU/IO scales with ballots × selections; no covering structure for JSON keys |
| DB-002 | P2 | `PartyCamp.logoDataUrl` / `Candidate.photoUrl` / `manifestoPdfDataUrl` as unbounded strings inflate row size |
| DB-003 | P2 | `ResultsRelease.includedBallotIdsJson` / snapshots as large text |
| DB-004 | P3 | `Announcement` filtered by `approvalStatus` without composite `(electionId, approvalStatus)` |

## Critical query: `aggregateLiveTallies`

Location: `backend/src/lib/electionLogic.ts` (~507–654).

Pattern:

1. CTE `scoped` — ballots for election (optional station/since).  
2. `jsonb_each_text(selectionsJson::jsonb)` lateral explode.  
3. Aggregate votes, per-station votes, station ballot counts.  
4. Cached **4s** unless `bypassCache`.

**Impact at scale (theoretical):** each cache miss scans all ballots for the election. At 10k ballots × ~10 positions ≈ 100k JSON key emissions per miss.

## ORM / connection

- `connection_limit` default **3** (`prisma.ts`) — **IN-001**.  
- `withDb` retries transient disconnects (Render-oriented) — good resilience, can amplify load under failure storms.

## N+1

- Admin list endpoints generally batch by `electionId` (good).  
- Risk areas: any UI that fetches media per candidate individually (public photo routes are OK if browser-cached; admin grids loading data URLs are not).

## Phase 2 required DB work (not done now)

1. Isolated DB with synthetic 1k–50k ballots.  
2. `EXPLAIN ANALYZE` for tally SQL and cast unique insert.  
3. Measure planning time, rows, buffers.  
4. Only then propose indexes / materialized tallies.
