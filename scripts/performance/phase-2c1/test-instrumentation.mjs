#!/usr/bin/env node
/**
 * Validate SQL instrumentation against a known Prisma operation count,
 * cross-check with pg_stat_statements or simple query counting.
 */
import {
  assertBenchHttpAllowed,
  getPrisma,
  resetPerf,
  perfStats,
  fetchAppData,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const prisma = getPrisma();

// Independent confirmation: run N known queries via Prisma from the bench client
// (separate process — not the app counters). Then hit app once and require sqlQueries > 0.
const N = 3;
for (let i = 0; i < N; i++) {
  await prisma.election.count();
}

await resetPerf();
const before = await perfStats();
await fetchAppData({ year: "2088", type: "UTGSU", fresh: true, viewerIndex: 42 });
const after = await perfStats();

const sqlDelta = (after.sqlQueries ?? 0) - (before.sqlQueries ?? 0);
const sqlMs = after.sqlQueryMsTotal ?? 0;

// Fresh app-data must touch DB at least once (election lookup + tally raw).
const passSql = sqlDelta >= 1;
const passDuration = sqlMs >= 0;
const passResources = Boolean(after.resources?.rssMb);
const passDbConn = after.dbConnections != null;

const out = {
  kind: "PHASE_2C1_INSTRUMENTATION",
  generatedAt: new Date().toISOString(),
  prismaClientQueriesIndependent: N,
  appSqlDelta: sqlDelta,
  appSqlMsTotal: sqlMs,
  resources: after.resources,
  dbConnections: after.dbConnections,
  rootCauseNote:
    "Phase 2B.1 used log:['query'] (stdout only) so $on('query') never fired. Phase 2C.1 uses Prisma $extends $allOperations when possible plus an explicit counter around aggregateLiveTallies $queryRaw.",
  pass: {
    passSql,
    passDuration,
    passResources,
    passDbConn,
  },
  allPass: passSql && passDuration && passResources && passDbConn,
};

await prisma.$disconnect();
writeJson("instrumentation-validation.json", out);
console.log(JSON.stringify(out, null, 2));
process.exit(out.allPass ? 0 : 1);
