# 02 — Feature and Route Inventory

Machine inventory: `results/api-inventory.json` (39 routes).

## Admin UI routes (`backend/src/app`)

| Route | Feature | Notes |
|---|---|---|
| `/login` | Admin authentication | JWT session via `/api/auth/login` |
| `/admin` | Dashboard overview | Polls `/api/admin/dashboard` every **30s** |
| `/admin/results` | Live charts (bars/compare/donut) | Polls `/api/admin/results/live` |
| `/admin/publish` | Results publication | Polls every **30s** |
| `/admin/elections` | Create/configure/open/close | Status + roster APIs |
| `/admin/candidates` | Candidate CRUD + media | Large forms; photo/PDF uploads |
| `/admin/parties` | Party camps / coalitions | Logos as data URLs |
| `/admin/announcements` | Create + approve/reject | |
| `/admin/audit` | Audit log browser | |
| `/admin/stations` | Polling stations | |
| `/admin/submissions` | Legacy officer submissions | **API deprecated** |

## Student app screens (`app/src/app`)

| Screen | Feature |
|---|---|
| `onboarding` | First-run |
| `sign-in` | Clerk OTP |
| `(tabs)/home` | Election discovery + live card |
| `(tabs)/candidates` + `[id]` + manifesto | Profiles / PDFs |
| `(tabs)/parties` + `[id]` | Camps |
| `(tabs)/results` | Race bars / compare / donut / seats |
| `(tabs)/announcements` | Feed |
| `(tabs)/faq`, `about` | Static-ish content |
| `vote/index`, `vote/program`, `vote/ballot` | Eligibility, station/program, cast |

## Polling officer

- Dedicated officer submission APIs: **deprecated** (explicit 410/error responses).
- Marble-admin contains older localStorage-era officer UX — treat as **legacy / not production API path**.

## API surface (summary)

| Area | Paths (examples) | Auth |
|---|---|---|
| Public | `/api/public/app-data`, `elections`, `eligible-elections`, media, push | Mostly public + rate limit |
| Voter | `/api/voter/ballots` GET/POST | Clerk / voter key |
| Admin | `/api/admin/*` | JWT + org scope |
| Auth | `/api/auth/login`, `/api/auth/me` | Credentials / JWT |

Full method list: see JSON inventory.

## Workflow cost sketches (static — not timed)

### Dashboard load (admin)

1. `requireAdminContext` → JWT verify + `adminUser` + assignments query.  
2. Scoped election lookup.  
3. Cached dashboard builder (5s TTL): `findElectionForPublic` + `aggregateLiveTallies` (+ optional windowed tallies) + announcement count + 10 audit rows.  
4. Client re-fetch every 30s.

**Bottleneck candidates:** tally SQL on cache miss; assignment queries; payload size with candidate photos URLs.

### Student home + results while voting open

1. Initial `refresh()` → `/api/public/app-data` (8s TTL unless fresh).  
2. `LiveTotalsPoller` every **6s** → `refreshLive()` → **`fresh=1`** (cache bypass).  
3. Charts re-render from Zustand store.

**Bottleneck candidates:** forced uncached tallies × concurrent students; mobile bandwidth; RN re-renders.

### Vote cast

See architecture sequence. Integrity relies on `@@unique([electionId, voterKeyHash])`. Side effects after 201 are async (good for latency).
