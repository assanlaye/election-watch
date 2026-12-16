# 01 — System Architecture

## Implemented stack (verified in repo)

| Layer | Technology | Evidence |
|---|---|---|
| Admin + API | Next.js **15.5.x**, React 19, App Router | `backend/package.json`, `backend/src/app/**` |
| Student app | Expo **57** / React Native **0.86**, Expo Router | `app/package.json`, `app/src/app/**` |
| Marketing / download site | Next.js 15 (`web/`) | `web/package.json` |
| Database | **PostgreSQL** via Prisma 6 | `backend/prisma/schema.prisma` |
| Admin auth | Custom JWT (`jose`) + bcrypt password hashes | `backend/src/lib/auth.ts` |
| Student auth | **Clerk** (`@clerk/backend`, `@clerk/expo`) | `clerkVoter.ts`, app sign-in |
| Org RBAC | `AdminAssignment` + unit codes (UTGSU/ITCA/…) | `orgAccess.ts`, schema |
| Charts | Recharts 3 (admin results) | `backend/src/app/admin/results/page.tsx` |
| Icons | Phosphor (sidebar) + Lucide (many UI controls) | AdminShell, searchable-select |
| Push | Expo push tokens + Web Push (VAPID) | schema + public push routes |
| Cache | Process-local TTL map | `backend/src/lib/ttlCache.ts` |
| Hosting hints | Neon/Render-oriented Prisma URL params; EAS for mobile | `prisma.ts`, `app/eas.json` |

## Not implemented / deprecated (do not invent)

- **Polling officer vote submissions APIs** return explicit “no longer supported” (`admin/submissions*`).
- **WebSockets / SSE** for live results: **not found**; polling only.
- **CDN image pipeline**: candidate photos/logos often stored as DB `String` / data URLs; public routes proxy media.
- **Shared Redis / HTTP edge cache for tallies**: not present (only in-process TTL + short `Cache-Control` on public app-data).

## Mermaid — high-level architecture

```mermaid
flowchart TB
  subgraph clients [Clients]
    AdminWeb[Admin Next.js UI]
    StudentApp[Expo Student App / PWA]
    WebMarketing[web/ Marketing]
  end

  subgraph backend [backend Next.js :4000]
    AdminPages[Admin RSC/Client pages]
    API[App Router API routes]
    TTL[ttlCache process Map]
    AuthAdmin[JWT requireAuth / requireAdminContext]
    AuthVoter[Clerk requireClerkVoter]
    Logic[electionLogic aggregateLiveTallies]
  end

  subgraph data [Data]
    PG[(PostgreSQL Neon/Render)]
    Clerk[(Clerk)]
    ExpoPush[Expo Push API]
    WebPush[Web Push endpoints]
  end

  AdminWeb --> AdminPages
  AdminWeb --> API
  StudentApp --> API
  StudentApp --> Clerk
  API --> AuthAdmin
  API --> AuthVoter
  AuthAdmin --> PG
  AuthVoter --> Clerk
  API --> Logic
  Logic --> TTL
  Logic --> PG
  API --> ExpoPush
  API --> WebPush
  WebMarketing --> S3ish[Optional S3 APK upload]
```

## Request lifecycle — student live results poll

```mermaid
sequenceDiagram
  participant App as Student App
  participant API as GET /api/public/app-data?fresh=1
  participant Cache as ttlCache
  participant DB as PostgreSQL

  App->>API: every 6s while votingOpen
  Note over API: fresh=1 skips app-data cache
  API->>DB: findElectionForPublic
  alt revealVotes
    API->>Cache: aggregateLiveTallies (bypassed if fresh)
    Cache-->>API: miss → SQL jsonb_each_text aggregate
    API->>DB: tally SQL
  end
  API-->>App: UserAppData JSON + Cache-Control
```

## Request lifecycle — cast ballot

```mermaid
sequenceDiagram
  participant App as Ballot UI
  participant API as POST /api/voter/ballots
  participant Clerk as Clerk
  participant DB as PostgreSQL

  App->>API: selections + homeUnit/station
  API->>API: rateLimit
  API->>DB: election + candidates + stations (often parallel)
  API->>Clerk: requireClerkVoter / email|mat resolve
  opt gated election
    API->>DB: EligibleVoter lookup
  end
  API->>DB: Ballot.create unique(electionId,voterKeyHash)
  API->>API: cacheDel app-data + tallies
  API-->>App: 201 or 409 duplicate
  Note over API,DB: audit + signup count async after response
```

## Scaling-sensitive architectural choices

1. **In-process TTL cache** — lost on cold start; not shared across instances.
2. **`connection_limit=3`** injected into `DATABASE_URL` — protects Neon/Render from connection storms but caps concurrency.
3. **JSON ballot selections** — flexible, but live tallies explode JSON per ballot on cache miss.
4. **Media in Postgres strings** — large rows inflate backups, ORM reads, and admin payloads when selected.
5. **Dual clients (admin Next + Expo)** — same API surface; both can poll simultaneously during peaks.
