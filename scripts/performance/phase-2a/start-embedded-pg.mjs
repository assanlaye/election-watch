#!/usr/bin/env node
/**
 * Start an isolated embedded PostgreSQL for Phase 2A benchmarks.
 * Writes connection info to docs/performance-audit/phase-2a/results/local-db.json
 * (password redacted in console; full URL only in local results file gitignored pattern caution).
 *
 * Usage: node scripts/performance/phase-2a/start-embedded-pg.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../..");
const backend = path.join(root, "backend");
const resultsDir = path.join(root, "docs/performance-audit/phase-2a/results");

// Resolve embedded-postgres from backend node_modules (package is ESM).
let EmbeddedPostgres;
try {
  const backendRequire = createRequire(path.join(backend, "package.json"));
  EmbeddedPostgres = backendRequire("embedded-postgres");
  if (EmbeddedPostgres.default) EmbeddedPostgres = EmbeddedPostgres.default;
} catch (e) {
  console.error(
    "embedded-postgres not found under backend/node_modules. Install with:\n  cd backend && npm install --no-save embedded-postgres@19.0.0-beta.20",
  );
  console.error(String(e?.message || e));
  process.exit(1);
}

const dataDir = path.join(root, ".perf-pg-data");
const port = Number(process.env.PERF_PG_PORT || 55432);
const password = process.env.PERF_PG_PASSWORD || "perf_local_only";
const database = process.env.PERF_PG_DATABASE || "election_watch_perf";

fs.mkdirSync(resultsDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password,
  port,
  persistent: true,
});

console.log(`Starting embedded Postgres on 127.0.0.1:${port} …`);
await pg.initialise();
await pg.start();
try {
  await pg.createDatabase(database);
} catch {
  // already exists
}

const url = `postgresql://postgres:${encodeURIComponent(password)}@127.0.0.1:${port}/${database}?schema=public&sslmode=disable&connection_limit=10`;

const meta = {
  kind: "embedded-postgres",
  host: "127.0.0.1",
  port,
  database,
  user: "postgres",
  dataDir: path.relative(root, dataDir).replace(/\\/g, "/"),
  startedAt: new Date().toISOString(),
  // Store URL for local scripts only — do not commit secrets to remote if password customized.
  databaseUrl: url,
};
fs.writeFileSync(
  path.join(resultsDir, "local-db.json"),
  JSON.stringify(meta, null, 2),
);
fs.writeFileSync(
  path.join(resultsDir, "local-db.env"),
  `DATABASE_URL=${url}\n`,
);

console.log(
  JSON.stringify(
    {
      ok: true,
      host: meta.host,
      port: meta.port,
      database: meta.database,
      dataDir: meta.dataDir,
      databaseUrlWrittenTo: "docs/performance-audit/phase-2a/results/local-db.env",
    },
    null,
    2,
  ),
);
console.log(
  "Keep this process running, or use persistent dataDir and restart with the same script.",
);

// Keep alive
process.on("SIGINT", async () => {
  console.log("Stopping embedded Postgres…");
  await pg.stop();
  process.exit(0);
});
await new Promise(() => {});
