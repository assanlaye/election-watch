# Election Watch backend (IEC admin + API)

Next.js App Router API plus the **Marble UTG Election Command Center** admin UI (same sidebar/dashboard/section implementation as `marble-utg`).

How this backend connects to the Expo app (what / why / how): see the [repo root README](../README.md).

## Stack

- Next.js 15 + TypeScript + Tailwind + shadcn/ui (Marble Admin)
- Prisma + **PostgreSQL** (`DATABASE_URL` = `postgresql://…` — Render, Neon, or local Postgres)
- JWT auth for IEC chairman / officers (`/api/auth/login`)
- Public unauthenticated `GET /api/public/app-data` with publish-gated tallies

## Quick start

```bash
cd backend
npm install
npx prisma db push
npm run db:seed
npm run dev
```

- Admin UI: http://localhost:4000/admin  
  - Chairman (UTGSU): `admin` / `admin123`  
  - ITCA unit admin: `itca` / `itca123`
- Public API: http://localhost:4000/api/public/app-data

## Transparency controls

- Results stay at zero in the public projection until **Publish** is used.
- Publish stores an immutable JSON snapshot + SHA-256 hash on the election.
- Every mutating admin action writes an `AuditLog` row; CSV export at `/admin/audit`.
- Station pipeline: officer enters totals → submit → chairman approve/reject → aggregates.

## Eligible voters (IEC roster)

New elections are created with `requiresEligibleVoters: true`. The IEC uploads a CSV of **8-digit mat numbers** on `/admin/elections` before opening voting. Only signed-in students on that list can cast a ballot.

Past / seeded races (UTGSU 2025, UTGSU 2026, demo ITCA) stay **ungated** (`requiresEligibleVoters: false`).

## Expo

Set in the mobile app:

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:4000
```

Backend also needs Clerk for roster-gated ballots:

```env
CLERK_SECRET_KEY=sk_...
```

`usePublicAppData` fetches `/api/public/app-data` with seed fallback.
