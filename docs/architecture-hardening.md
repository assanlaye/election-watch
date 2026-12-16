# Election Watch — Architecture Hardening Plan

Captured from the NAPES e-voting comparison (2026) and Election Watch review.  
**Goal:** keep the multi-org campus product, adopt stricter election invariants.  
**Out of scope for now:** IEC eligible-voter roster CSV upload (see [Deferred](#deferred--production-only)).

---

## Current product stance (until production push)

| Race | Who may vote | How identity is proven |
|------|----------------|-------------------------|
| **UTGSU** | Signed-in students | Clerk session (`@utg.edu.gm`); app sign-in bumps `registeredVoters` |
| **Associations** (ITCA, SoSHSA, …) | Signed-in students whose **home association** matches | Clerk + home unit on profile; cast only **UTGSU + that association** |

- No roster CSV required to open or cast.
- Home association is chosen **once**, stored on Clerk (`unsafeMetadata.homeUnit`) + device cache; shown on profile; never re-prompt returning users.
- Alliance / Coalition = UTGSU only; Team Red / Blue = associations only.

---

## Do now (priority order)

### 1. Fairness — hide public tallies until close/publish

- Public `/api/public/app-data` and the student Results tab must **not** show live vote counts while the election is open.
- Show zeros / “results pending” until `status === closed` **or** results are published.
- IEC admin live dashboard / publish page keep full live tallies.

### 2. Clerk-required cast (no client `voterKey` trust)

- Every `POST /api/voter/ballots` requires a verified Clerk Bearer token.
- Double-vote key = hash of stable Clerk identity (user id or verified mat/email), never a client-invented `voterKey`.
- Remove or ignore the ungated `voterKey`-only cast path.

### 3. Lock the product rules that keep breaking

Server + client must enforce:

- Cannot open or publish an election with **0 candidates**.
- Empty elections never appear in the public catalog / app-data.
- No Alliance/Coalition camps or candidates on association elections (and no Team Red/Blue on UTGSU).
- No cross-union data merge (blank `electionType` must not leak another race’s parties/candidates).
- Home association: set once; skip chooser when already known.

### 4. Production Clerk keys

- Use `pk_live_` / `sk_live_` for production OTP to real student inboxes.
- Keep Test mode disabled in the production Clerk instance. Clerk controls whether it accepts test codes.
- `app/.env` and `app/eas.json` (`preview` / `production` env) must both use `pk_live_`. A `pk_test_` key forces `+clerk_test` aliases and OTP `424242` in the sign-in flow.
- After switching keys, restart Expo (`npx expo start -c`) and rebuild any APK — `EXPO_PUBLIC_*` is baked in at bundle/build time.

### 5. Ballot secrecy (practical)

- After cast, do not expose full selections via a casual “get my ballot” API for browsing.
- Admin day-to-day views: tallies + audit; avoid easy voter↔choices joins for unit admins.
- Keep publish snapshot + hash for release integrity.

### 6. Optional later (not blocking)

- Accreditor role (physical ID → short-lived vote unlock) for high-stakes UTGSU polls.
- Stronger anonymisation (selections not trivially joinable to identity in one DB dump).

---

## Deferred — production only

### IEC eligible-voter roster upload

**Do not implement / re-enable for the current phase.**

When pushing for production:

1. Reintroduce `requiresEligibleVoters` (or equivalent) **per election**, starting with UTGSU if IEC demands a mat list.
2. Admin CSV upload of mat numbers (`EligibleVoter`).
3. Cast path: Clerk JWT → resolve mat → must be on roster for that election.
4. Opening voting may require a non-empty roster **only** for elections that opt into this mode.
5. Associations can stay “login = registered” unless IEC later requires the same gate.

Until then: treat newly signed-in users as registered voters (ITCA-style), with home association scoping casts.

---

## Explicitly keep (do not rip out)

- Multi-org model: UTGSU + home association.
- Expo PWA + Next.js admin/API split.
- Party camps (Alliance/Coalition vs Team Red/Blue).
- Results publish workflow + snapshot hash.
- Audit logging, rate limits, org-scoped admins.

## Explicitly do not chase

- Blockchain / full E2E cryptographic verifiability for campus elections (unless a future research track).

---

## Suggested implementation sequence

1. Fairness gate on public app-data + Results UI.  
2. Clerk-only cast + hashed identity.  
3. Harden election-family / empty-election / home-unit rules (finish any remaining leaks).  
4. Live Clerk keys for production deploy.  
5. Secrecy hardening (API + admin views).  
6. **After production push:** roster mode for gated elections.

---

## Reference

- Comparison context: NAPES Federal Polytechnic Ilaro web e-voting paper (IJASER 2026) — stronger on fairness, accreditation split, and vote↔voter schema separation; Election Watch stronger on multi-org product scope.
- Related code: `backend/src/lib/electionLogic.ts`, `eligibleVoterPolicy.ts`, `orgAccess.ts`, `app/src/lib/electionAccess.ts`, `homeUnit.ts`, `electionIsolation.ts`, `app/src/app/sign-in.tsx`.
