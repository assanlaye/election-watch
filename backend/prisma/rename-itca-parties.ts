/**
 * Rename ITCA parties: Team Red → Team Dynamic,
 * Team Blue → Innovation and Excellence.
 *
 * Usage: npx tsx prisma/rename-itca-parties.ts
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const RENAMES: {
  from: string;
  to: string;
  shortName: string;
  color: string;
  motto: string;
}[] = [
  {
    from: "Team Red",
    to: "Team Dynamic",
    shortName: "DYNAMIC",
    color: "#d50000",
    motto: "ITCA Team Dynamic",
  },
  {
    from: "Team Blue",
    to: "Innovation and Excellence",
    shortName: "Excellence",
    color: "#1565c0",
    motto: "ITCA Innovation and Excellence",
  },
  // Legacy labels that may still exist
  {
    from: "Innovation and Excellence Team",
    to: "Innovation and Excellence",
    shortName: "Excellence",
    color: "#1565c0",
    motto: "ITCA Innovation and Excellence",
  },
];

async function main() {
  for (const { from, to, shortName, color, motto } of RENAMES) {
    const candidates = await prisma.candidate.updateMany({
      where: {
        party: from,
        election: { OR: [{ type: "ITCA" }, { title: "ITCA" }] },
      },
      data: { party: to },
    });
    const camps = await prisma.partyCamp.updateMany({
      where: {
        name: from,
        election: { OR: [{ type: "ITCA" }, { title: "ITCA" }] },
      },
      data: { name: to, shortName, color, motto },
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
