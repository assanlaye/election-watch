/**
 * Wipe ITCA 2027 ballots (and results releases) so testers can vote again.
 * Does NOT touch candidates, stations, camps, or election settings.
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const elections = await prisma.election.findMany({
  where: {
    year: "2027",
    OR: [
      { type: { equals: "ITCA", mode: "insensitive" } },
      { title: { equals: "ITCA", mode: "insensitive" } },
      { title: { contains: "ITCA", mode: "insensitive" } },
    ],
  },
  select: {
    id: true,
    title: true,
    type: true,
    year: true,
    status: true,
    _count: { select: { ballots: true, candidates: true } },
  },
});

if (!elections.length) {
  console.error("No ITCA 2027 election found.");
  await prisma.$disconnect();
  process.exit(1);
}

for (const election of elections) {
  console.log(
    `Clearing votes for ${election.type || election.title} ${election.year} (${election.id}) — ${election._count.ballots} ballots, ${election._count.candidates} candidates kept`,
  );

  const releases = await prisma.resultsRelease.deleteMany({
    where: { electionId: election.id },
  });
  const ballots = await prisma.ballot.deleteMany({
    where: { electionId: election.id },
  });

  await prisma.election.update({
    where: { id: election.id },
    data: { resultsPublishedAt: null },
  });

  console.log(
    JSON.stringify(
      {
        electionId: election.id,
        deletedBallots: ballots.count,
        deletedReleases: releases.count,
        candidatesUntouched: election._count.candidates,
      },
      null,
      2,
    ),
  );
}

await prisma.$disconnect();
