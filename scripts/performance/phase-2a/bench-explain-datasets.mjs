#!/usr/bin/env node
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
  const line = fs
    .readFileSync(envFile, "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith("DATABASE_URL="));
  return line.slice("DATABASE_URL=".length).trim();
}

const databaseUrl = loadDatabaseUrl();
assertIsolatedDatabaseUrl(databaseUrl);
process.env.DATABASE_URL = databaseUrl;

const { PrismaClient } = require(path.join(backend, "node_modules/@prisma/client"));
const prisma = new PrismaClient();

async function main() {
  const titles = ["PERF-A-UTGSU", "PERF-B-UTGSU-2090", "PERF-C-UTGSU"];
  const out = {
    kind: "EXPLAIN_BY_DATASET",
    generatedAt: new Date().toISOString(),
    rows: [],
  };
  for (const title of titles) {
    const e = await prisma.election.findFirst({ where: { title } });
    if (!e) continue;
    const count = await prisma.ballot.count({ where: { electionId: e.id } });
    const sql = `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) WITH scoped AS (
      SELECT b."selectionsJson" FROM "Ballot" b WHERE b."electionId" = '${e.id}'
    ), votes AS (
      SELECT sel.value AS cid, COUNT(*)::int AS votes
      FROM scoped s,
      LATERAL jsonb_each_text(s."selectionsJson"::jsonb) AS sel
      WHERE sel.value IS NOT NULL AND sel.value <> ''
      GROUP BY sel.value
    ) SELECT * FROM votes`;
    const rows = await prisma.$queryRawUnsafe(sql);
    const meta = rows[0]["QUERY PLAN"][0];
    out.rows.push({
      title,
      electionId: e.id,
      ballots: count,
      executionMs: meta["Execution Time"],
      planningMs: meta["Planning Time"],
    });
  }
  fs.mkdirSync(resultsDir, { recursive: true });
  fs.writeFileSync(
    path.join(resultsDir, "explain-by-dataset.json"),
    JSON.stringify(out, null, 2),
  );
  console.log(JSON.stringify(out, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
