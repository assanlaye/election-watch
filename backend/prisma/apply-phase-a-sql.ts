/**
 * Apply Phase A publish-immutability triggers.
 * Refuses non-local databases unless ALLOW_REMOTE_DB_WRITE=1.
 *
 *   npx tsx prisma/apply-phase-a-sql.ts
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { PrismaClient } from "@prisma/client";

import { isLocalDatabaseUrl } from "../src/lib/env";

async function main() {
  if (!isLocalDatabaseUrl() && process.env.ALLOW_REMOTE_DB_WRITE !== "1") {
    throw new Error("Refusing to apply Phase A SQL to a non-local database");
  }
  const sql = readFileSync(
    path.join(process.cwd(), "prisma/sql/phase-a-publish-immutability.sql"),
    "utf8",
  );
  const prisma = new PrismaClient();
  try {
    await prisma.$executeRawUnsafe(sql);
    console.log("Phase A publish-immutability triggers applied.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
