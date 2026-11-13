# Election Watch

UTGSU election monitoring: an **Expo student app** and an **IEC admin console** that share one **Next.js API + Prisma database**. This README explains how those pieces connect — **what** is wired, **why** it works that way, and **how** to run and verify end-to-end.

Folder-specific ops live in:

- [`backend/README.md`](backend/README.md) — admin UI, Prisma, seed, JWT
- [`app/README.md`](app/README.md) — Expo / Clerk app notes
- [`web/README.md`](web/README.md) — public product landing (marketing site)

---

## What: one backend, two clients

| Piece | Role |
|-------|------|
| [`backend/`](backend/) | Next.js on port **4000**: admin UI (`/admin`), public API, voter ballot API, Prisma (SQLite locally) |
| [`app/`](app/) | Expo student app: browse elections, candidates, announcements; cast votes with Clerk |
| [`web/`](web/) | Next.js marketing site (port **3000**): product landing — separate from admin/API |

There is **no** separate sync service, WebSocket layer, or message queue. Both clients talk HTTP to the same API; the database is the source of truth.

```mermaid
flowchart LR
  AdminUI["Admin /admin"] -->|"JWT write APIs"| API["Next.js :4000"]
  ExpoApp["Expo app"] -->|"GET /api/public/app-data"| API
  ExpoApp -->|"POST /api/voter/ballots"| API
  API --> DB[(Prisma DB)]
  AdminUI -->|"poll live / dashboard 5–8s"| API
```

### Main endpoints

| Direction | Endpoint | Purpose |
|-----------|----------|---------|
| Admin → app | `GET /api/public/app-data` | Elections, candidates, stations, camps, **approved** announcements |
| Admin → app (results) | Same, after publish | Vote tallies only when `resultsPublishedAt` is set |
| App → admin | `POST /api/voter/ballots` | Store an online ballot; admin live views pick it up on poll |
| Admin only | `POST /api/admin/results/publish` | Publish **all ballots** for a station (or all stations); permanent |

### Data flows — what shows where

| Action | Where it lands | When the other side sees it |
|--------|----------------|-----------------------------|
| Create election / candidates | DB via admin APIs | App on next `GET /api/public/app-data` |
| Approve announcement | DB | App after refresh |
| Student casts ballot | `Ballot` row | Admin live/dashboard within poll interval (~5–8s) |
| Publish station | `ResultsRelease` + `resultsPublishedAt` | App results after next app-data fetch |


Key app files:

- [`app/src/lib/api.ts`](app/src/lib/api.ts) — `EXPO_PUBLIC_API_BASE_URL`, `fetchPublicAppData`, `castBallot`
- [`app/src/store/publicStore.ts`](app/src/store/publicStore.ts) — loads API data or falls back to bundled dummy
- [`app/src/hooks/usePublicAppData.ts`](app/src/hooks/usePublicAppData.ts) — screens subscribe here

Key backend files:

- [`backend/src/app/api/public/app-data/route.ts`](backend/src/app/api/public/app-data/route.ts)
- [`backend/src/app/api/voter/ballots/route.ts`](backend/src/app/api/voter/ballots/route.ts)
- [`backend/src/app/api/admin/results/publish/route.ts`](backend/src/app/api/admin/results/publish/route.ts)
- [`backend/src/lib/electionLogic.ts`](backend/src/lib/electionLogic.ts) — tallies, projection, publish gate

---

## Why: design choices

### Single public bundle (`/api/public/app-data`)

**What:** One GET returns the shape the student UI needs (election meta, candidates, stations, announcements, tallies when published).

**Why:** Fewer round-trips and a single place to version the "user app" contract. Screens share [`usePublicAppData`](app/src/hooks/usePublicAppData.ts) instead of each calling different endpoints.

### Publish gate for public tallies

**What:** Until a station (or all stations) is published, public projection keeps vote counts at zero. Admin live APIs still see every online ballot.

**Why:** Controlled release — IEC can watch turnout live internally, then release station results deliberately. Matches the product rule that **published results cannot be unpublished**.

### Station-by-station publish, no caps

**What:** Publish includes **all** ballots for that station and merges into the current public release. No "release up to N votes" caps. Unpublish is rejected by the API.

**Why:** Simpler mental model for officers: a station is either not public or fully public. Caps invited partial/confusing releases.

### Dummy fallback in the app

**What:** If the API is unreachable, the store loads bundled seed data (`source: "dummy"`). Photos may also be filled from seed when the API omits URLs.

**Why:** The UI remains usable offline / before backend setup. The tradeoff: a failed connection can look like "real" data unless you check `source`. Prefer treating `source === "dummy"` as **not connected**.

### Clerk on the client; hashed `voterKey` on the server

**What:** Vote screens require Clerk sign-in. The ballot API stores `SHA-256(voterKey)` with a unique constraint per election — it does **not** verify a Clerk JWT today.

**Why:** Blocks simple double-submit for the same client key with low backend complexity. Stronger eligibility (server-side Clerk / matricule checks) is a deliberate follow-up.

### Admin polls; app loads on mount

**What:** Admin dashboard / publish / shell poll every ~5–8s. The Expo app refreshes public data mainly when the store loads (mount / year change).

**Why:** Admin needs near-live monitors during counting. The app stayed simple; focus refresh and light polling are planned so students see admin edits without remounting (see [Planned improvements](#planned-improvements)).

### `EXPO_PUBLIC_API_BASE_URL`

**What:** Expo only embeds env vars prefixed with `EXPO_PUBLIC_` at build/start time. Default is `http://localhost:4000`.

**Why:** Same codebase can target local backend, LAN IP (physical phone), or a deployed API. Changing the var requires restarting Expo (or rebuilding EAS).

---

## How: run the product landing

```bash
cd web
npm install
npm run dev
```

Opens at http://localhost:3000. Deploy `web/` on its own URL; keep `backend/` on the API/admin host.

## How: run and connect

### 1. Start the backend

```bash
cd backend
npm install
npx prisma db push
npm run db:seed   # optional demo data
npm run dev
```

- Admin: http://localhost:4000/admin
- Public probe: http://localhost:4000/api/public/app-data
- Default chairman (after seed): see [`backend/README.md`](backend/README.md)

### 2. Point the Expo app at the API

In `app/.env` (or `.env.local`):

```env
# Same machine / emulator / Expo web
EXPO_PUBLIC_API_BASE_URL=http://localhost:4000

# Physical phone on same Wi-Fi — use your PC's LAN IP, not localhost
# EXPO_PUBLIC_API_BASE_URL=http://192.168.x.x:4000

EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_...
```

Restart Expo after changing env (`npx expo start -c` if the old URL is cached).

### 3. CORS (Expo web)

Native builds often send no `Origin` and are fine. Expo **web** must be allowed. Backend defaults include common local ports; override with:

```env
CORS_ORIGINS=http://localhost:8081,http://localhost:19006
```

### 4. EAS / production builds

Set `EXPO_PUBLIC_API_BASE_URL` to the **deployed** backend URL in EAS env / [`app/eas.json`](app/eas.json). If it is missing, builds fall back to `localhost` and will not reach your server.

---

## How: verify bidirectional sync

Use this checklist after both processes are running.

1. **Admin → app (roster)**
   Create or edit an election and candidates in admin → force a fresh app load (reload / reopen) → roster matches admin.
   Confirm the app is on API data (`source === "api"`, not `"dummy"`).

2. **App → admin (votes)**
   Open voting (Clerk signed in, election **open**, station chosen) → submit a ballot → within a few seconds, admin Dashboard / Publish **live** counts increase.

3. **Admin → app (results)**
   On Publish results, publish that station → refresh the app → public results / tallies appear. Unpublished stations stay at zero publicly.

4. **Failure mode**
   Stop the backend → reload the app → expect dummy seed and/or error; do not treat that as live election data.

---

## Env reference

| Variable | Where | Purpose |
|----------|--------|---------|
| `EXPO_PUBLIC_API_BASE_URL` | Expo app | Backend origin (no trailing slash required) |
| `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` | Expo app | Student auth UI |
| `CLERK_SECRET_KEY` | Backend | Verify student session for roster-gated ballots |
| `DATABASE_URL` | Backend | Prisma connection (`file:./dev.db` locally) |
| Auth / JWT secrets | Backend | Admin login sessions |
| `CORS_ORIGINS` | Backend | Comma-separated allowed browser origins |

New elections require an IEC **eligible-voter CSV** (8-digit mats) before opening. Past races (UTGSU 2025/2026) stay ungated.

---

## Planned improvements

Not implemented in this documentation pass; intended so the connection **feels** live without remounting the app:

1. **Refresh on focus** — re-fetch when Home / Results / Announcements / Vote regain focus.
2. **Light polling** (~15–20s) while the app is open against `/api/public/app-data`.
3. **Pull-to-refresh** on Home and Results.
4. **Visible connection status** when `source === "dummy"` or the last fetch failed.
5. **EAS env** for API base URL on preview/production profiles.

WebSockets / SSE are unnecessary at this stage; poll + focus refresh is enough for admin edits and published results to show up.

---

## Out of scope (for now)

- Realtime push (SSE / WebSockets)
- Server-side Clerk JWT verification on `POST /api/voter/ballots`
- Showing **unpublished** live tallies inside the student app (publish gate stays)

---

## Quick mental model

```
Admin creates election & roster  →  DB  →  app GET app-data  →  students see roster
Student votes                    →  DB  →  admin polls live   →  IEC sees turnout
Admin publishes station          →  DB  →  app GET app-data  →  students see tallies
```

If the app "doesn't update," check in order: backend running → correct `EXPO_PUBLIC_API_BASE_URL` → `source === "api"` → for results, whether that station was **published**.