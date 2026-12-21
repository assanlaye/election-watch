/**
 * One-time repair for the accidental empty publication of UTGSU 2027.
 *
 * Dry run (default): npx tsx prisma/repair-utgsu-2027-draft.ts
 * Apply:             npx tsx prisma/repair-utgsu-2027-draft.ts --apply
 *
 * The apply path refuses to run unless the election has zero ballots and
 * exactly one empty result release. It preserves the existing audit history,
 * appends a repair audit row, and leaves candidates/roster/stations untouched.
 */
import "dotenv/config";

import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const apply = process.argv.includes("--apply");

type RepairTarget = Awaited<ReturnType<typeof loadTarget>>;

async function loadTarget(db: Prisma.TransactionClient | PrismaClient) {
  const matches = await db.election.findMany({
    where: {
      title: { equals: "UTGSU", mode: "insensitive" },
      year: "2027",
    },
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      status: true,
      closesAt: true,
      resultsPublishedAt: true,
      resultsSnapshotHash: true,
      showLiveResultsToPublic: true,
      _count: { select: { ballots: true, releases: true, candidates: true } },
      releases: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: {
          id: true,
          ballotCount: true,
          includedBallotIdsJson: true,
          snapshotHash: true,
          createdAt: true,
        },
      },
    },
  });

  if (matches.length !== 1) {
    throw new Error(
      `Refusing repair: expected exactly one UTGSU 2027 election, found ${matches.length}`,
    );
  }
  return matches[0]!;
}

function parseIds(raw: string) {
  try {
    const value = JSON.parse(raw || "[]");
    return Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

function assertRepairable(target: NonNullable<RepairTarget>) {
  if (target._count.ballots !== 0) {
    throw new Error(
      `Refusing repair: UTGSU 2027 has ${target._count.ballots} ballot(s)`,
    );
  }
  if (!target.resultsPublishedAt) {
    throw new Error("Refusing repair: UTGSU 2027 is not marked as published");
  }
  if (target.releases.length !== 1) {
    throw new Error(
      `Refusing repair: expected exactly one accidental release, found ${target.releases.length}`,
    );
  }
  const release = target.releases[0];
  const includedIds = parseIds(release.includedBallotIdsJson);
  if (release.ballotCount !== 0 || !includedIds || includedIds.length !== 0) {
    throw new Error("Refusing repair: the result release is not empty");
  }
}

function summary(target: NonNullable<RepairTarget>) {
  return {
    id: target.id,
    election: `${target.title} ${target.year}`,
    status: target.status,
    closesAt: target.closesAt?.toISOString() ?? null,
    resultsPublishedAt: target.resultsPublishedAt?.toISOString() ?? null,
    ballots: target._count.ballots,
    releases: target._count.releases,
    candidates: target._count.candidates,
    releaseBallots: target.releases.map((release) => release.ballotCount),
  };
}

async function main() {
  const inspected = await loadTarget(prisma);
  assertRepairable(inspected);
  console.log(JSON.stringify({ mode: apply ? "apply" : "dry-run", before: summary(inspected) }, null, 2));

  if (!apply) {
    console.log("Dry run passed. Re-run with --apply to perform the guarded repair.");
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(
        'LOCK TABLE "Election", "ResultsRelease", "Ballot", "AuditLog" IN ACCESS EXCLUSIVE MODE',
      );
      const target = await loadTarget(tx);
      assertRepairable(target);

      const triggers = await tx.$queryRaw<Array<{ tgname: string }>>`
        SELECT tgname
        FROM pg_trigger
        WHERE NOT tgisinternal
          AND tgname IN ('ew_election_publish_immutable', 'ew_release_publish_immutable')
      `;
      const triggerNames = new Set(triggers.map((row) => row.tgname));

      if (triggerNames.has("ew_release_publish_immutable")) {
        await tx.$executeRawUnsafe(
          'ALTER TABLE "ResultsRelease" DISABLE TRIGGER ew_release_publish_immutable',
        );
      }
      if (triggerNames.has("ew_election_publish_immutable")) {
        await tx.$executeRawUnsafe(
          'ALTER TABLE "Election" DISABLE TRIGGER ew_election_publish_immutable',
        );
      }

      await tx.resultsRelease.deleteMany({ where: { electionId: target.id } });
      await tx.election.update({
        where: { id: target.id },
        data: {
          status: "draft",
          resultsPublishedAt: null,
          resultsSnapshotJson: null,
          resultsSnapshotHash: null,
          showLiveResultsToPublic: false,
        },
      });

      if (triggerNames.has("ew_election_publish_immutable")) {
        await tx.$executeRawUnsafe(
          'ALTER TABLE "Election" ENABLE TRIGGER ew_election_publish_immutable',
        );
      }
      if (triggerNames.has("ew_release_publish_immutable")) {
        await tx.$executeRawUnsafe(
          'ALTER TABLE "ResultsRelease" ENABLE TRIGGER ew_release_publish_immutable',
        );
      }

      await tx.auditLog.create({
        data: {
          actorUsername: "system-repair",
          action: "election.repair.accidental-empty-publication",
          entityType: "Election",
          entityId: target.id,
          summary:
            "Restored UTGSU 2027 to draft after removing one accidental zero-ballot result release",
          beforeJson: JSON.stringify({
            status: target.status,
            resultsPublishedAt: target.resultsPublishedAt,
            resultsSnapshotHash: target.resultsSnapshotHash,
            releaseIds: target.releases.map((release) => release.id),
            ballotCount: 0,
          }),
          afterJson: JSON.stringify({
            status: "draft",
            resultsPublishedAt: null,
            resultsSnapshotHash: null,
            releaseCount: 0,
            ballotCount: 0,
          }),
          unitCode: target.type || target.title,
        },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      maxWait: 10_000,
      timeout: 30_000,
    },
  );

  const repaired = await loadTarget(prisma);
  if (
    repaired.status !== "draft" ||
    repaired.resultsPublishedAt ||
    repaired._count.ballots !== 0 ||
    repaired._count.releases !== 0
  ) {
    throw new Error("Repair committed but post-repair verification failed");
  }
  console.log(JSON.stringify({ repaired: true, after: summary(repaired) }, null, 2));
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
