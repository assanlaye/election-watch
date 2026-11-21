/**
 * Restore published registeredVoters on closed/historic elections.
 * Usage: node scripts/restore-historic-registered-voters.mjs
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const HISTORIC = [
  { type: "UTGSU", year: "2026", registeredVoters: 5200 },
  { type: "UTGSU", year: "2025", registeredVoters: 4500 },
];

async function main() {
  for (const u of HISTORIC) {
    const r = await prisma.election.updateMany({
      where: {
        year: u.year,
        status: "closed",
        OR: [{ type: u.type }, { title: u.type }],
      },
      data: { registeredVoters: u.registeredVoters },
    });
    console.log(`${u.type} ${u.year} → ${u.registeredVoters} (rows ${r.count})`);
  }

  const itca = await prisma.election.findFirst({
    where: {
      year: "2026",
      OR: [{ type: "ITCA" }, { title: "ITCA" }],
    },
    select: { id: true, registeredVoters: true, status: true },
  });
  console.log(
    `ITCA 2026 registeredVoters=${itca?.registeredVoters ?? "missing"} status=${itca?.status ?? "?"}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
