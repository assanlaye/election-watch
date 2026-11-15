/** Give ITCA 2027 more voting time for testers. */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const election = await prisma.election.findFirst({
  where: {
    year: "2027",
    OR: [
      { type: { equals: "ITCA", mode: "insensitive" } },
      { title: { equals: "ITCA", mode: "insensitive" } },
    ],
  },
});
if (!election) {
  console.error("ITCA 2027 not found");
  process.exit(1);
}
const closesAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);
await prisma.election.update({
  where: { id: election.id },
  data: { closesAt, status: "open", resultsPublishedAt: null },
});
console.log(
  JSON.stringify(
    {
      id: election.id,
      closesAt: closesAt.toISOString(),
      previous: election.closesAt,
    },
    null,
    2,
  ),
);
await prisma.$disconnect();
