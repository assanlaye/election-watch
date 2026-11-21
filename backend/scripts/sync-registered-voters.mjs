/**
 * Sync registeredVoters from AppSignup audits for OPEN elections only.
 * Closed / historic races keep their published registered-voter totals.
 *
 * Usage: node scripts/sync-registered-voters.mjs
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const elections = await prisma.election.findMany({
    select: {
      id: true,
      title: true,
      type: true,
      year: true,
      status: true,
      registeredVoters: true,
    },
  });

  for (const el of elections) {
    const label = `${el.type || el.title} ${el.year}`;
    if (el.status !== "open") {
      console.log(`skip ${label}: closed/historic (kept ${el.registeredVoters})`);
      continue;
    }

    const count = await prisma.auditLog.count({
      where: {
        action: "voter.app_signup",
        entityType: "AppSignup",
        entityId: { startsWith: `${el.id}:` },
      },
    });
    if (count === el.registeredVoters) {
      console.log(`ok   ${label}: ${count}`);
      continue;
    }
    await prisma.election.update({
      where: { id: el.id },
      data: { registeredVoters: count },
    });
    console.log(`fix  ${label}: ${el.registeredVoters} → ${count}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
