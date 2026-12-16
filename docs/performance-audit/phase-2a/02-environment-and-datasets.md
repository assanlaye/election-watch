# 02 — Environment and Datasets

## Isolation controls

- Scripts call `assertIsolatedDatabaseUrl()` — refuse Neon/AWS/Supabase/Render/etc.  
- Local URL written to `results/local-db.env` (gitignored).  
- Production `.env` never used for seed/EXPLAIN/API benches (process env override to localhost).

## Local PostgreSQL

| Item | Value |
|---|---|
| Distribution | EnterpriseDB **portable binaries 16.4** under `.perf-pgsql/` |
| Data dir | `.perf-pgdata16/` |
| Listen | `127.0.0.1:55433` |
| Database | `election_watch_perf` |
| Auth | trust (local only) |
| Schema apply | `prisma db push --skip-generate` (no new migrations) |

**Note:** `embedded-postgres` npm package started but failed on Windows (`CreateProcess` / autovacuum fork errors). Portable PG used instead.

## Admin test account (synthetic)

- Username: `perf_chairman`  
- Password: `perf-admin-local-only`  
- Role: chairman + UTGSU assignment  

## Datasets

Seed: `node scripts/performance/phase-2a/seed-synthetic.mjs --dataset all`

| Dataset | Elections | Ballots (approx) | Eligible | Candidates |
|---|---|---|---|---|
| A | PERF-A-UTGSU | 400 | 500 | 10 |
| B | 3× PERF-B-UTGSU-209x | 1500 each | ~1666 each | 30 each |
| C | PERF-C-UTGSU / ITCA / HIST | 8000 / 3000 / 2000 | 10k / 4k / 1k | 30 / 6 / 6 |

Constraints honored: unique `voterKeyHash`, valid position→candidate selections, stations created, tiny PNG data URLs for photos/logos (synthetic).

## Cleanup

Re-run seed (wipes `title LIKE PERF-%` then recreates). Or drop DB `election_watch_perf`.

## Reproduce

```bat
REM 1) start portable postgres (pg_ctl -D .perf-pgdata16 -o "-p 55433" start)
REM 2) set DATABASE_URL from results/local-db.env
cd backend
npx prisma db push --skip-generate
cd ..
node scripts/performance/phase-2a/seed-synthetic.mjs --dataset all
```
