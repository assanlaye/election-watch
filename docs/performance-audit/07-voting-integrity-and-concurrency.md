# 07 — Voting Integrity and Concurrency

## Cast lifecycle (implemented)

File: `backend/src/app/api/voter/ballots/route.ts`.

1. Rate limit by IP.  
2. Load election + candidates + stations (parallel when `electionId` known).  
3. Status / closesAt / org home-unit checks.  
4. Identity: Clerk email (temp allow), eligible mat roster, or opaque `voterKey`.  
5. Resolve/create virtual polling station (UTGSU campus / ITCA program).  
6. Validate every required contested seat has a selection.  
7. `prisma.ballot.create` with `voterKeyHash`.  
8. On unique violation → **409** “already cast”.  
9. Invalidate tally/app-data caches; audit + signup counting **after** response.

## Integrity protections present

| Control | Mechanism |
|---|---|
| One ballot per voter per election | DB `@@unique([electionId, voterKeyHash])` |
| Opaque voter id | SHA-256 hash; no clear mat beside vote |
| Election must be `open` + not past `closesAt` | Application checks |
| Selection validation | Candidate must belong to position |
| Incomplete ballot rejected | Required seats enforced |
| Gated elections | `EligibleVoter` unique mat list |
| Org isolation | `canCastForElectionType` + home unit |

## Concurrency observations

| ID | Priority | Observation |
|---|---|---|
| VI-001 | P1 | Duplicate prevention is DB-enforced (good). Application catch maps any create error to 409 — could mask non-unique failures (ops risk, not double-count). |
| VI-002 | P2 | Station `create` race uses try/catch + re-find (OK) but adds latency under parallel first voters per campus/program. |
| VI-003 | P2 | Cache delete is best-effort in-process; other instances may serve stale tallies up to TTL even after cast (fresh poll mitigates for the casting client). |
| VI-004 | P3 | Async post-cast audit failure is logged only — vote already committed (correct preference: accept vote, repair audit). |

## Caching vs integrity

- Tallies may be briefly stale (seconds) — acceptable for display if not used for eligibility.  
- Eligibility and ballot uniqueness are **not** served from TTL cache (good).  
- Do **not** cache “hasVoted” affirmatively without including election id + voter hash and short TTL — not currently a hot path issue.

## Automated concurrency tests

**NOT EXECUTED** in Phase 1 (would require isolated DB + synthetic voters).  
Recommended Phase 2: k6 script posting parallel ballots with same `voterKeyHash` expecting exactly one 201 and rest 409.

## Correctness precedence

No evidence in code of intentionally accepting duplicate ballots. Primary scale risk is **availability** (timeouts under connection limit), which could cause client retries — unique constraint remains the safety net.
