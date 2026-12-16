# 08 — Authentication Performance

## Admin authentication

| Step | Implementation |
|---|---|
| Login | `POST /api/auth/login` — bcrypt verify + JWT (`jose`) |
| Session | Bearer JWT, 12h default |
| Per request | `requireAuth` → JWT verify + **DB** `adminUser.findUnique` (`isActive`) |
| Org scope | `requireAdminContext` → `loadAssignments` query |

**Finding AU-001 (P2):** Every admin API hits Postgres for active-user check after cryptographic verify. Under dashboard polling this is extra RTT on top of tallies.

**Finding AU-002 (P3):** Assignments loaded per context; could be embedded in JWT with version stamp (Phase 2 design) — not recommended without security review.

## Student authentication

| Step | Implementation |
|---|---|
| Sign-in | Clerk Expo OTP (`@clerk/expo`) |
| API | `requireClerkVoter` verifies Clerk JWT; may call Clerk Backend API for email |
| Vote | Mat / email derived keys |

**Finding AU-003 (P1):** Vote cast and eligibility paths may incur **Clerk network RTT** in addition to DB — latency dominated by external provider under load. Quotas not measured (**NOT MEASURED**).

## Dashboard auth call count (static estimate)

One soft dashboard refresh:

1. JWT verify (CPU).  
2. `adminUser` select.  
3. Assignments query.  
4. Election + tallies + extras.

Navigation to another admin page repeats 1–3 per API call (no shared client-side session cache beyond token storage).

## OTP / paid quotas

Phase 1 did **not** trigger Clerk OTP emails.

## Metrics

Auth provider p95 latency: **NOT MEASURED**.
