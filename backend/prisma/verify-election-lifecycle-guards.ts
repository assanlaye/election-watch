/**
 * Non-mutating integration check for database election lifecycle guards.
 * Every attempted write is wrapped in a transaction and rolled back even if a
 * guard is missing.
 */
import "dotenv/config";

import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const SHOULD_HAVE_FAILED = "__guard_should_have_rejected_write__";

async function expectGuardRejection(
  name: string,
  operation: (tx: Prisma.TransactionClient) => Promise<unknown>,
) {
  try {
    await prisma.$transaction(async (tx) => {
      await operation(tx);
      throw new Error(SHOULD_HAVE_FAILED);
    });
  } catch (error) {
    if (error instanceof Error && error.message === SHOULD_HAVE_FAILED) {
      throw new Error(`${name}: database guard did not reject the write`);
    }
    console.log(`PASS ${name}`);
    return;
  }
  throw new Error(`${name}: expected a database rejection`);
}

async function main() {
  const election = await prisma.election.findUnique({
    where: { title_year: { title: "UTGSU", year: "2027" } },
    include: { stations: { take: 1, select: { id: true } } },
  });
  if (!election || election.status !== "draft" || election.resultsPublishedAt) {
    throw new Error("UTGSU 2027 must be an unpublished draft for this check");
  }
  const station = election.stations[0];
  if (!station) throw new Error("UTGSU 2027 has no polling station");

  await expectGuardRejection("draft result release", (tx) =>
    tx.resultsRelease.create({
      data: {
        electionId: election.id,
        stationIdsJson: "[]",
        includedBallotIdsJson: "[]",
        ballotCount: 0,
      },
    }),
  );

  await expectGuardRejection("draft publication marker", (tx) =>
    tx.election.update({
      where: { id: election.id },
      data: { resultsPublishedAt: new Date() },
    }),
  );

  await expectGuardRejection("ballot on draft election", (tx) =>
    tx.ballot.create({
      data: {
        electionId: election.id,
        stationId: station.id,
        voterKeyHash: "lifecycle-guard-verification-only",
        selectionsJson: "{}",
      },
    }),
  );

  const unchanged = await prisma.election.findUnique({
    where: { id: election.id },
    select: {
      status: true,
      resultsPublishedAt: true,
      _count: { select: { ballots: true, releases: true } },
    },
  });
  if (
    !unchanged ||
    unchanged.status !== "draft" ||
    unchanged.resultsPublishedAt ||
    unchanged._count.ballots !== 0 ||
    unchanged._count.releases !== 0
  ) {
    throw new Error("Lifecycle verification changed election data");
  }
  console.log("All lifecycle guards passed; election data is unchanged.");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
