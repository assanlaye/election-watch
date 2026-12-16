#!/usr/bin/env node
/**
 * Read-only EXPLAIN (ANALYZE, BUFFERS) for hot tally-like queries on local DB.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { assertIsolatedDatabaseUrl } from "./lib/refuse-production-db.mjs";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../..");
const backend = path.join(root, "backend");
const resultsDir = path.join(root, "docs/performance-audit/phase-2a/results");

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL.trim();
  const envFile = path.join(resultsDir, "local-db.env");
  const line = fs.readFileSync(envFile, "utf8").split(/\r?\n/).find((l) => l.startsWith("DATABASE_URL="));
  return line.slice("DATABASE_URL=".length).trim();
}

const databaseUrl = loadDatabaseUrl();
assertIsolatedDatabaseUrl(databaseUrl);
process.env.DATABASE_URL = databaseUrl;

const { PrismaClient } = require(path.join(backend, "node_modules/@prisma/client"));
const prisma = new PrismaClient();

async function explain(label, sql) {
  const rows = await prisma.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`);
  return { label, plan: rows };
}

async function main() {
  const election = await prisma.election.findFirst({
    where: { title: { startsWith: "PERF-" } },
    orderBy: { createdAt: "desc" },
  });
  if (!election) throw new Error("No PERF election found — seed first");

  const id = election.id;
  const out = {
    kind: "EXPLAIN_ANALYZE_LOCAL",
    generatedAt: new Date().toISOString(),
    electionId: id,
    title: election.title,
    plans: [],
  };

  out.plans.push(
    await explain(
      "count_ballots_by_election",
      `SELECT COUNT(*) FROM "Ballot" WHERE "electionId" = '${id}'`,
    ),
  );

  out.plans.push(
    await explain(
      "tally_jsonb_each_text",
      `WITH scoped AS (
         SELECT b.id, b."stationId", b."selectionsJson"
         FROM "Ballot" b
         WHERE b."electionId" = '${id}'
       ),
       votes AS (
         SELECT sel.value AS "candidateId", COUNT(*)::int AS votes
         FROM scoped s,
         LATERAL jsonb_each_text(s."selectionsJson"::jsonb) AS sel
         WHERE sel.value IS NOT NULL AND sel.value <> ''
         GROUP BY sel.value
       )
       SELECT * FROM votes`,
    ),
  );

  out.plans.push(
    await explain(
      "candidates_by_election",
      `SELECT id, name, position, party FROM "Candidate" WHERE "electionId" = '${id}'`,
    ),
  );

  fs.mkdirSync(resultsDir, { recursive: true });
  fs.writeFileSync(path.join(resultsDir, "explain-analyze.json"), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ ok: true, electionId: id, plans: out.plans.length }, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
