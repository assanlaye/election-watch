# Election Watch API contract

Base URL (dev): `http://localhost:4000`

## Public

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/public/app-data?year=&electionId=` | none | `UserAppData` projection; live tallies while `status=open`, frozen release tallies after publish; drafts stay at **0** |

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
| PATCH | `/api/admin/elections/:id/status` | chairman |
| POST | `/api/admin/elections/:id/publish` | chairman `{ publish: boolean }` — stores snapshot + SHA-256 |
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

1. Public tallies: live while election is `open`; frozen to the published release after `resultsPublishedAt`; hidden for drafts.
2. Publish freezes `resultsSnapshotJson` + `resultsSnapshotHash`.
3. Mutating admin actions append `AuditLog` rows.
4. Expo `/vote` is a local practice ballot — it must not write server tallies.
