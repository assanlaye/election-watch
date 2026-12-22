import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const e = await prisma.election.findMany({
  where: {
    OR: [
      { type: { contains: "ITCA", mode: "insensitive" } },
      { title: { contains: "ITCA", mode: "insensitive" } },
    ],
  },
  select: {
    id: true,
    title: true,
    type: true,
    year: true,
    status: true,
    closesAt: true,
    resultsPublishedAt: true,
    _count: { select: { eligibleVoters: true } },
    updatedAt: true,
    _count: { select: { candidates: true, ballots: true, stations: true } },
  },
});
console.log(JSON.stringify(e, null, 2));
await prisma.$disconnect();
