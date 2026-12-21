/**
 * Apply Phase A.2 integrity triggers. Remote writes require an explicit opt-in.
 *
 *   $env:DATABASE_URL="postgresql://ewphasea@127.0.0.1:55434/election_watch_phase_a?sslmode=disable"
 *   npx tsx prisma/apply-phase-a2-sql.ts
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

function assertIsolatedDatabaseUrl(url = process.env.DATABASE_URL ?? "") {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("DATABASE_URL is missing or invalid");
  }
  const host = parsed.hostname;
  const port = parsed.port || "5432";
  const db = parsed.pathname.replace(/^\//, "").split("?")[0];
  const local = host === "127.0.0.1" || host === "localhost" || host === "::1";
  const explicitlyAllowedRemote = process.env.ALLOW_REMOTE_DB_WRITE === "1";
  if (
    !explicitlyAllowedRemote &&
    (!local || port !== "55434" || db !== "election_watch_phase_a")
  ) {
    throw new Error(
      "Refusing remote database operation without ALLOW_REMOTE_DB_WRITE=1",
    );
  }
}

function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = "";
  let dollarTag: string | null = null;
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (!dollarTag && ch === "-" && sql[i + 1] === "-") {
      while (i < sql.length && sql[i] !== "\n") i += 1;
      current += "\n";
      continue;
    }
    if (ch === "$") {
      const rest = sql.slice(i);
      const match = rest.match(/^\$[A-Za-z0-9_]*\$/);
      if (match) {
        const tag = match[0];
        current += tag;
        i += tag.length - 1;
        dollarTag = dollarTag === tag ? null : dollarTag ?? tag;
        continue;
      }
    }
    if (!dollarTag && ch === ";") {
      const trimmed = current.trim();
      if (trimmed) statements.push(trimmed);
      current = "";
      continue;
    }
    current += ch;
  }
  const tail = current.trim();
  if (tail) statements.push(tail);
  return statements;
}

async function main() {
  assertIsolatedDatabaseUrl();
  const sql = readFileSync(
    path.join(process.cwd(), "prisma/sql/phase-a2-integrity.sql"),
    "utf8",
  );
  const prisma = new PrismaClient();
  try {
    const statements = splitSqlStatements(sql);
    await prisma.$transaction(
      async (tx) => {
        for (const statement of statements) {
          await tx.$executeRawUnsafe(statement);
        }
      },
      { maxWait: 10_000, timeout: 30_000 },
    );
    const triggers = await prisma.$queryRawUnsafe<
      Array<{ tgname: string; table_name: string }>
    >(
      `select tgname, tgrelid::regclass::text as table_name
       from pg_trigger
       where not tgisinternal and tgname like 'ew_%'
       order by 1`,
    );
    console.log("Phase A.2 integrity triggers applied.");
    console.log(JSON.stringify(triggers, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
