<p align="center">
  <img src="docs/assets/logos/election-watch-logo.png" alt="Election Watch" width="96" />
</p>

<h1 align="center">Election Watch</h1>

<p align="center">
  Campus election software for the University of The Gambia.
</p>

<p align="center">
  Students vote and follow results. IEC officers run the election from one shared console.
</p>

<p align="center">
  <a href="https://electionwatch.live/">Open the student app</a>
  ·
  <a href="#quick-start">Quick start</a>
  ·
  <a href="docs/README.md">Documentation</a>
</p>

---

Election Watch keeps a campus election in one record: eligible voters, the slate, each ballot, turnout, and the published result. IEC officers load a roster, open voting, watch the count, and release results. Students sign in with a UTG email, cast one ballot, and follow the race from the phone or the PWA.

The database is the official record. The student app, admin console, and marketing site all read from the same Next.js API.

<p align="center">
  <img src="docs/assets/screenshots/apphome.png" alt="Student home during an open election" width="210" />
  &nbsp;
  <img src="docs/assets/screenshots/appresults.png" alt="Published student results" width="210" />
  &nbsp;
  <img src="docs/assets/screenshots/admindashboard.png" alt="IEC admin dashboard" width="430" />
</p>

## Table of contents

1. [Background](#background)
2. [What Election Watch covers](#what-election-watch-covers)
3. [Roles and surfaces](#roles-and-surfaces)
4. [Architecture](#architecture)
5. [How an election moves](#how-an-election-moves)
6. [Trust and result release](#trust-and-result-release)
7. [Repository layout](#repository-layout)
8. [API surface](#api-surface)
9. [Clients](#clients)
10. [Quick start](#quick-start)
11. [Configuration](#configuration)
12. [Documentation](#documentation)
13. [Current status](#current-status)

## Background

Campus elections stall when the roster lives in a spreadsheet, ballots live on paper, and the count lives in a second file. Officers cannot tell who is eligible until the queue forms. Students cannot see a trustworthy result until someone types the totals again.

Election Watch is built so PostgreSQL holds that record. A new election stays in draft until the IEC uploads the eligible-voter list. A signed-in student on that list casts one ballot. Public tallies stay hidden until the IEC either enables live counts or publishes. Publish writes a snapshot and a SHA-256 hash, and that release stays public.

UTG runs more than one union. UTGSU and the faculty associations share one admin shell. Each officer account is scoped to its assigned unit.

## What Election Watch covers

| Area | Capability |
|---|---|
| **Student voting** | Sign in with Clerk email OTP, confirm a home association, and cast one ballot |
| **Results** | Follow published tallies, with faculty filters on UTGSU races |
| **Candidates and parties** | Browse slates, manifestos, and party camps for the selected union |
| **Roster gate** | New elections require an eligible-voter file before voting can open |
| **IEC admin** | Create drafts, upload rosters, manage slates, start voting, publish results |
| **Unit scope** | UTGSU and association officers use the same console for their own elections |
| **Live monitoring** | Admin views poll turnout; students see live counts only when the IEC turns that on |
| **Audit** | Mutating admin actions write an audit log |
| **Marketing** | Public site, waitlist, and Android APK download |

## Roles and surfaces

Each role uses a different client. Election data still goes through the same API.

| Role | Surface | Typical actions |
|---|---|---|
| **Student** | Expo app and PWA at [electionwatch.live](https://electionwatch.live/) | Sign in, confirm home association, vote, follow results |
| **IEC officer** | `/admin` on the API host | Run elections for the assigned unit |
| **Public visitor** | Marketing site in `web/` | Read about the product, join the waitlist, open the student app |

Officer roles are `chairman` and `unit_admin`. Access is assignment-based: an account manages elections for its organization unit.

```mermaid
flowchart LR
  Student[Student] --> App[Expo / PWA]
  Officer[IEC officer] --> Admin[Admin UI]
  Visitor[Visitor] --> Web[Marketing site]
  App -->|Clerk session| API[Next.js API]
  Admin -->|JWT| API
  Web -->|student app link| App
  API --> DB[(PostgreSQL)]
```

## Architecture

```mermaid
flowchart TB
  subgraph Clients
    Expo["Expo app<br/>PWA / Android"]
    Admin["Admin UI<br/>/admin"]
    Marketing["Marketing<br/>web/"]
  end

  Clerk["Clerk<br/>email OTP"]
  API["Next.js API<br/>App Router"]
  DB[("PostgreSQL<br/>Prisma")]

  Expo -->|sign in| Clerk
  Clerk -->|verify| API
  Expo -->|HTTPS| API
  Admin -->|JWT| API
  Marketing -->|waitlist + APK| MarketingStore[("Waitlist DB<br/>R2 APK")]
  API --> DB
```

| Piece | Path | Local port | Responsibility |
|---|---|---|---|
| Student client | [`app/`](app/) | 8081 | Expo Router app, Android, and web/PWA |
| API and IEC admin | [`backend/`](backend/) | 4000 | Auth, ballots, public app data, admin UI |
| Marketing site | [`web/`](web/) | 3000 | Landing page, waitlist, APK download |
| Shared rules | [`shared/`](shared/) | — | Positions, parties, home-association mapping |

The student app refreshes public data on load, on focus, and on a short poll while voting is open. Admin views poll live tallies. Production PWA traffic on `electionwatch.live` calls `/api` on the same origin.

UTGSU ballots are stored against a campus station derived from the student's home association. An ITCA student voting in the UTGSU election is recorded on station `SITC`. Results filters use those campus codes: `FL`, `SITC`, `SAS`, `SAES`, `SBPA`, `SAE`, `SoE`, `SJDM`, `SMAHS`.

## How an election moves

1. An IEC officer creates a **draft** and uploads the eligible-voter roster as `.xlsx`, `.xls`, or CSV with a `MAT` column of 8-digit numbers.
2. Officers add parties and candidates, set the voting end time, then start the election from launch review.
3. Start requires at least one candidate, a future end time, and a roster on gated elections. After start, the roster, candidates, and end time lock. Voting ends automatically at that deadline.
4. A signed-in student whose mat number is on the roster casts one ballot. The API stores a hashed voter identity and the selections.
5. Officers watch live turnout in admin. Students see live counts only when **Show live vote counts to students** is on.
6. After voting ends, officers can publish official results by station or for every station. Public clients then show the released tallies.

```text
Draft + roster  →  students see the slate
Student ballot  →  admin live totals move
IEC publishes   →  students see released results
```

## Trust and result release

- Student identity is a verified `@utg.edu.gm` Clerk session. The ballot API stores a SHA-256 hash of the voter key.
- One ballot is allowed per voter per election.
- Public tallies stay hidden until live results are enabled or the IEC publishes.
- Publish writes an immutable snapshot and hash. A published election stays released: it remains public, and it stays out of draft, open, and delete.
- New elections are roster-gated. Historical seeded races can remain ungated.

## Repository layout

```text
election-watch/
├── app/                 Expo student app (Android, web/PWA)
├── backend/             Next.js API + IEC admin
│   ├── prisma/          Schema, seed, admin provisioning
│   └── src/app/admin/   Admin routes
├── web/                 Marketing site
├── shared/              Shared election rules
├── docs/                Formal SRS, design, security, and handover set
└── README.md            This file
```

Package notes: [`app/README.md`](app/README.md), [`backend/README.md`](backend/README.md), [`web/README.md`](web/README.md).

## API surface

Local API base: `http://localhost:4000`

| Area | Path | Auth |
|---|---|---|
| Public election bundle | `GET /api/public/app-data` | None |
| Public election list | `GET /api/public/elections` | None |
| Student eligibility | `GET /api/public/voter-eligibility` | Clerk |
| Cast ballot | `POST /api/voter/ballots` | Clerk |
| Admin login | `POST /api/auth/login` | Username and password |
| Admin elections | `/api/admin/elections` | JWT |
| Eligible-voter roster | `/api/admin/elections/:id/voters` | JWT |
| Admin candidates and camps | `/api/admin/candidates`, `/api/admin/camps` | JWT |
| Live results | `GET /api/admin/results/live` | JWT |
| Publish | `POST /api/admin/results/publish` | JWT |

The student UI reads one public bundle. Admin write APIs stay behind JWT and unit scope.

## Clients

| Client | Path | Purpose |
|---|---|---|
| Student app | `app/` | Voting, results, candidates, parties, announcements |
| IEC admin | `backend/src/app/admin/` | Elections, slates, roster, publish, audit |
| Marketing | `web/` | Product landing, waitlist, Android download |

**Student app.** Expo Router with Clerk. Local web talks to `http://localhost:4000`. On `electionwatch.live`, the PWA uses same-origin `/api`.

**IEC admin.** Next.js pages on the API host. Sign in at `/login`. The same shell serves every assigned unit.

**Marketing.** Separate Next.js app. Waitlist rows go to its own Postgres table. `/download` serves the latest Android APK from Cloudflare R2. Student CTAs open [electionwatch.live](https://electionwatch.live/).

## Quick start

### Prerequisites

- Node.js 20+
- PostgreSQL, local or Neon
- A Clerk project for student sign-in

### 1. Start the API and admin

```bash
cd backend
```

Copy the example env file:

```bash
# macOS / Linux
cp .env.example .env

# Windows PowerShell
Copy-Item .env.example .env
```

Set `DATABASE_URL`, `JWT_SECRET` (unique, at least 32 bytes), `CLERK_SECRET_KEY`, `IEC_CHAIRMAN_USERNAME`, and `IEC_CHAIRMAN_PASSWORD` (at least 12 characters).

```bash
npm install
npx prisma db push
npm run db:seed
npm run dev
```

`npm run db:seed` loads demo units and elections. It deletes existing election data in the target database, so run it only against a disposable local database.

- Admin: [http://localhost:4000/login](http://localhost:4000/login)
- Public probe: [http://localhost:4000/api/public/app-data](http://localhost:4000/api/public/app-data)

The API refuses to start when `JWT_SECRET` is missing, shorter than 32 bytes, or a known default.

To create or rotate an officer without reseeding:

```bash
# Set IEC_PROVISION_USERNAME, IEC_PROVISION_PASSWORD,
# IEC_PROVISION_ROLE=chairman|unit_admin, IEC_PROVISION_UNIT=UTGSU
npm run admin:provision
```

Provisioning against a non-local database requires `ALLOW_REMOTE_DB_WRITE=1`.

### 2. Start the student app

```bash
cd app
npm install
```

Create `app/.env`:

```env
EXPO_PUBLIC_API_BASE_URL=http://localhost:4000
EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
```

```bash
npx expo start
```

On a physical phone, set `EXPO_PUBLIC_API_BASE_URL` to the computer's LAN IP. Restart Expo after changing env.

### 3. Start the marketing site

```bash
cd web
```

```bash
# macOS / Linux
cp .env.example .env.local

# Windows PowerShell
Copy-Item .env.example .env.local
```

```bash
npm install
npm run dev
```

Opens at [http://localhost:3000](http://localhost:3000). Waitlist needs `DATABASE_URL`. APK download needs the `R2_*` values.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `DATABASE_URL` | Backend, web | PostgreSQL connection |
| `JWT_SECRET` | Backend | Admin session signing |
| `CLERK_SECRET_KEY` | Backend | Verify student sessions |
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | App | Student auth UI |
| `EXPO_PUBLIC_API_BASE_URL` | App | API origin for native and local web |
| `CORS_ORIGINS` | Backend | Extra browser origins |
| `IEC_CHAIRMAN_USERNAME` | Backend | Chairman username for seed |
| `IEC_CHAIRMAN_PASSWORD` | Backend | Chairman password for seed |
| `IEC_PROVISION_*` | Backend | Create or rotate one officer account |
| `RESEND_API_KEY` | Backend, Web | "You voted" email (backend); waitlist notification email (web) |
| `EMAIL_FROM` | Backend | Verified Resend sender for the "You voted" email |
| `R2_*` | Web | Android APK storage for `/download` |

Native builds need the public API URL at start or EAS build time. Keep production secrets out of the repository.

## Documentation

| Document | Contents |
|---|---|
| [`docs/README.md`](docs/README.md) | Formal set: SRS, design, security, QA, manuals, deployment, handover |
| [`backend/README.md`](backend/README.md) | Admin, Prisma, JWT, seed, provisioning |
| [`app/README.md`](app/README.md) | Expo app setup |
| [`web/README.md`](web/README.md) | Marketing site and Vercel deploy |

## Current status

**In place**

- Student voting, results, candidates, parties, and announcements
- IEC admin for elections, roster upload, launch review, publish, and audit
- Clerk student auth and JWT admin auth
- Unit-scoped officers on one shared console
- Marketing site and student PWA

**Notes**

- The LaTeX set in `docs/` is the long-form record. This README is the front door.
- Legal drafts in that set remain drafts until counsel approval.
- The repository root has no published license file.
