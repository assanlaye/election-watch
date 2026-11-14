/**
 * One-shot: rename ITCA parties to Team Red / Team Blue on existing rows.
 * Run: npx tsx prisma/rename-itca-parties.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const RENAMES: { from: string; to: string; shortName: string; color: string }[] =
  [
    {
      from: "Team Dynamic",
      to: "Team Red",
      shortName: "RED",
      color: "#d50000",
    },
    {
      from: "Team Alliance",
      to: "Team Red",
      shortName: "RED",
      color: "#d50000",
    },
    {
      from: "Innovation and Excellence Team",
      to: "Team Blue",
      shortName: "BLUE",
      color: "#1565c0",
    },
  ];

async function main() {
  for (const { from, to, shortName, color } of RENAMES) {
    const candidates = await prisma.candidate.updateMany({
      where: { party: from, election: { OR: [{ type: "ITCA" }, { title: "ITCA" }] } },
      data: { party: to },
    });
    const camps = await prisma.partyCamp.updateMany({
      where: {
        name: from,
        election: { OR: [{ type: "ITCA" }, { title: "ITCA" }] },
      },
      data: { name: to, shortName, color },
    });
    console.log(
      `${from} → ${to}: ${candidates.count} candidates, ${camps.count} camps`,
    );
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
