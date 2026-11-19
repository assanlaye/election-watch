/**
 * Delete association elections that have zero candidates (auto-created shells).
 * Keeps org units + admins. Safe for ITCA / ECOMANSA / SoSHSA empty drafts/opens.
 *
 *   npx tsx prisma/delete-empty-association-elections.ts
 */
import { prisma } from "../src/lib/prisma";

const ASSOCIATION_CODES = ["ITCA", "ECOMANSA", "SoSHSA", "SOSHSA"];

async function main() {
  const elections = await prisma.election.findMany({
    where: {
      OR: [
        { type: { in: ASSOCIATION_CODES, mode: "insensitive" as never } },
        { title: { in: ASSOCIATION_CODES, mode: "insensitive" as never } },
      ],
    },
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      status: true,
      _count: { select: { candidates: true, ballots: true } },
    },
  });

  // Prisma `in` + mode isn't always supported — filter in JS as well.
  const targets = elections.filter((e) => {
    const code = (e.type || e.title || "").trim().toUpperCase();
    return (
      ASSOCIATION_CODES.map((c) => c.toUpperCase()).includes(code) &&
      e._count.candidates < 1
    );
  });

  console.log(
    "Found empty association elections:",
    JSON.stringify(targets, null, 2),
  );

  for (const e of targets) {
    if (e._count.ballots > 0) {
      console.warn(
        `Skip ${e.id} (${e.type} ${e.year}): has ${e._count.ballots} ballot(s)`,
      );
      continue;
    }

    await prisma.$transaction(async (tx) => {
      await tx.resultsRelease.deleteMany({ where: { electionId: e.id } });
      await tx.announcement.deleteMany({ where: { electionId: e.id } });
      await tx.eligibleVoter.deleteMany({ where: { electionId: e.id } }).catch(
        () => undefined,
      );
      await tx.partyCamp.deleteMany({ where: { electionId: e.id } });
      await tx.pollingStation.deleteMany({ where: { electionId: e.id } });
      await tx.candidate.deleteMany({ where: { electionId: e.id } });
      await tx.election.delete({ where: { id: e.id } });
    });
    console.log(`Deleted ${e.type} ${e.year} (${e.id}) status=${e.status}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
