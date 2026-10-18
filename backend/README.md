# Election Watch Backend

Hono + Prisma API for the Expo app and Vite admin dashboard.

## Setup

1. Copy `.env.example` → `.env`.
2. Install and set up the database:

```bash
npm install
npm run db:setup
```

3. Run API (port **4000**):

```bash
npm run dev
```

Phase 1 uses **SQLite** (`prisma/dev.db`) by default so you can run without Postgres. For production, set a Postgres `DATABASE_URL` and change `provider` in `prisma/schema.prisma` to `postgresql`.

## Auth

| Role | Credentials |
|------|-------------|
| Superadmin | `SUPERADMIN_USERNAME` / `SUPERADMIN_PASSWORD` (default `admin` / `admin123`) |
| Demo officer | `officer1` / `officer123` (seeded, approved) |

Send `Authorization: Bearer <token>` after `POST /api/admin/auth/login`.

## Key endpoints

| Method | Path | Auth |
|--------|------|------|
| GET | `/api/health` | none |
| GET | `/api/public/app-data?year=2026` | none |
| POST | `/api/admin/auth/login` | none |
| GET | `/api/admin/me` | JWT |
| GET | `/api/admin/dashboard` | JWT |
| GET | `/api/admin/audit` | superadmin JWT |
| GET | `/api/admin/candidates` | JWT (list; mutations 501) |
| GET | `/api/admin/camps` | JWT (list; mutations 501) |
| GET | `/api/admin/stations` | JWT |
| GET | `/api/admin/officers` | superadmin JWT |
| GET | `/api/admin/announcements` | JWT |
| GET | `/api/admin/vote-submissions` | JWT |

Mobile / admin: set API base to `http://localhost:4000` (use your LAN IP for a physical device).
