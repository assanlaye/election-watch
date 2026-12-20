# Election Watch — API and IEC admin

Next.js App Router API plus the IEC admin console. Product overview: [root README](../README.md).

## Stack

- Next.js 15, TypeScript, Tailwind
- Prisma and PostgreSQL
- JWT admin sessions (`POST /api/auth/login`)
- Clerk verification for roster-gated student ballots

## Quick start

```bash
cd backend
```

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Set `DATABASE_URL`, a unique `JWT_SECRET` of at least 32 bytes, `CLERK_SECRET_KEY`, `IEC_CHAIRMAN_USERNAME`, and `IEC_CHAIRMAN_PASSWORD`.

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

| Surface | URL |
|---|---|
| Admin login | [http://localhost:4000/login](http://localhost:4000/login) |
| Public app data | [http://localhost:4000/api/public/app-data](http://localhost:4000/api/public/app-data) |

The API refuses to start on a missing, short, or known-default `JWT_SECRET`.

`npm run db:seed` creates the chairman from `IEC_CHAIRMAN_USERNAME` and `IEC_CHAIRMAN_PASSWORD`. The password must be at least 12 characters. Seed deletes existing election data in the target database.

Optional local unit-admin passwords: `IEC_ITCA_PASSWORD`, `IEC_ECOMANSA_PASSWORD`, `IEC_SOSHSA_PASSWORD`.

Create or rotate one officer with:

```bash
# IEC_PROVISION_USERNAME
# IEC_PROVISION_PASSWORD
# IEC_PROVISION_ROLE=chairman|unit_admin
# IEC_PROVISION_UNIT=UTGSU
npm run admin:provision
```

Set `IEC_PROVISION_ROTATE=1` to change the password of an existing username. Provisioning against a non-local database requires `ALLOW_REMOTE_DB_WRITE=1`.

## Election controls

- New elections require an eligible-voter roster before voting opens
- Draft elections can still be edited
- Start locks the roster, candidates, and voting end time
- Live student tallies stay off until the IEC enables them
- Publish stores a snapshot and SHA-256 hash, and the release stays public
- Mutating admin actions write `AuditLog` rows
- Every officer account is scoped to its assigned organization unit

## Useful scripts

| Script | Purpose |
|---|---|
| `npm run dev` | API and admin on port 4000 |
| `npm run db:push` | Apply Prisma schema |
| `npm run db:seed` | Demo data for a local database |
| `npm run admin:provision` | Create or rotate one admin account |
| `npm run typecheck` | TypeScript check |
