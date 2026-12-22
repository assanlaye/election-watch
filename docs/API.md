# Election Watch API contract

`registeredVoters` is the number of unique students on the election's uploaded
eligible-voter roster. Elections without a roster report zero.

Base URL (dev): `http://localhost:4000`

## Public

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/public/app-data?year=&electionId=` | none | `UserAppData` projection; candidate tallies stay at **0** until a frozen release is published |

## Auth (IEC)

| Method | Path | Notes |
|--------|------|-------|
| POST | `/api/auth/login` | `{ username, password }` → `{ token, user }` |
| GET | `/api/auth/me` | Bearer JWT |

## Admin (Bearer JWT)

| Method | Path | Role |
|--------|------|------|
| GET | `/api/admin/dashboard` | any |
| GET/POST | `/api/admin/elections` | GET any / POST chairman |
| PATCH/DELETE | `/api/admin/elections/:id` | chairman |
| PATCH | `/api/admin/elections/:id/status` | Authorized admin starts a draft with typed election confirmation. Voting ends at the saved deadline. |
| POST | `/api/admin/elections/:id/publish` | chairman `{ publish: true, confirmation }`; closed election with at least one ballot only |
| GET/POST | `/api/admin/candidates` | GET any / POST chairman |
| PATCH/DELETE | `/api/admin/candidates/:id` | chairman |
| GET/POST | `/api/admin/announcements` | any (officers create pending) |
| PATCH | `/api/admin/announcements/:id/approve\|reject` | chairman |
| GET/POST | `/api/admin/camps` | GET any / POST chairman |
| GET/POST | `/api/admin/stations` | GET any / POST chairman |
| GET/POST | `/api/admin/officers` | chairman |
| GET/POST | `/api/admin/submissions` | officers scoped to station |
| PATCH | `/api/admin/submissions/:id/approve\|reject` | chairman |
| GET | `/api/admin/audit-logs?format=json\|csv` | chairman |

## Transparency rules

1. Public candidate tallies remain hidden until voting is closed and a result release is deliberately published.
2. Publish freezes `resultsSnapshotJson` + `resultsSnapshotHash`.
3. Mutating admin actions append `AuditLog` rows.
4. Expo `/vote` writes authenticated ballots only while the server confirms the election is open and inside its voting window.
