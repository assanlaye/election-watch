/**
 * Re-restore UTGSU 2026 with FULL vote totals (not the temporary 10% scale).
 * Usage: npx tsx prisma/restore-utgsu-2026-full.ts
 */
import { PrismaClient, type PollingStation } from "@prisma/client";
import { createHash } from "crypto";

import { seedPhotoFor } from "../src/lib/candidatePhotos";
import {
  CANDIDATES_2026,
  FACULTIES_2026,
  type SeedCandidate,
} from "./seedSnapshots";

const prisma = new PrismaClient();

async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 6): Promise<T> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[retry ${i}/${attempts}] ${label}: ${msg.split("\n")[0]}`);
      await new Promise((r) => setTimeout(r, 2500 * i));
      try {
        await prisma.$connect();
      } catch {
        /* ignore */
      }
    }
  }
  throw last;
}

function buildBallotsFromTotals(params: {
  electionId: string;
  stations: { id: string }[];
  candidates: { id: string; position: string; votes: number }[];
  prefix: string;
}) {
  const byPosition = new Map<string, { id: string; votes: number }[]>();
  for (const c of params.candidates) {
    const list = byPosition.get(c.position) ?? [];
    list.push({ id: c.id, votes: c.votes });
    byPosition.set(c.position, list);
  }

  const queues = new Map<string, string[]>();
  let ballotCount = 0;
  for (const [position, list] of byPosition) {
    const queue: string[] = [];
    for (const c of list) {
      for (let i = 0; i < c.votes; i++) queue.push(c.id);
    }
    queues.set(position, queue);
    ballotCount = Math.max(ballotCount, queue.length);
  }

  const stationCount = Math.max(params.stations.length, 1);
  const rows = [];
  for (let i = 0; i < ballotCount; i++) {
    const selections: Record<string, string> = {};
    for (const [position, queue] of queues) {
      if (i < queue.length) selections[position] = queue[i]!;
    }
    const station = params.stations[i % stationCount]!;
    rows.push({
      electionId: params.electionId,
      stationId: station.id,
      voterKeyHash: `${params.prefix}-${i}`,
      selectionsJson: JSON.stringify(selections),
      castAt: new Date(Date.now() - (ballotCount - i) * 1000),
    });
  }
  return rows;
}

async function createBallotsInChunks(
  rows: {
    electionId: string;
    stationId: string;
    voterKeyHash: string;
    selectionsJson: string;
    castAt: Date;
  }[],
) {
  const chunkSize = 150;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    await withRetry(`ballots ${i}-${i + slice.length}`, () =>
      prisma.ballot.createMany({ data: slice }),
    );
    if (i === 0 || (i / chunkSize) % 5 === 0) {
      console.log(`  ballots ${Math.min(i + chunkSize, rows.length)}/${rows.length}`);
    }
  }
}

async function main() {
  await prisma.$connect();

  const election = await withRetry("find 2026", () =>
    prisma.election.findFirst({
      where: { OR: [{ type: "UTGSU" }, { title: "UTGSU" }], year: "2026" },
      select: { id: true },
    }),
  );
  if (!election) throw new Error("UTGSU 2026 election not found");

  const electionId = election.id;
  console.log("Restoring FULL UTGSU 2026 on", electionId);

  await withRetry("delete ballots", () =>
    prisma.ballot.deleteMany({ where: { electionId } }),
  );
  await withRetry("delete releases", () =>
    prisma.resultsRelease.deleteMany({ where: { electionId } }),
  );
  await withRetry("delete announcements", () =>
    prisma.announcement.deleteMany({ where: { electionId } }),
  );
  await withRetry("delete candidates", () =>
    prisma.candidate.deleteMany({ where: { electionId } }),
  );
  await withRetry("delete camps", () =>
    prisma.partyCamp.deleteMany({ where: { electionId } }),
  );
  await withRetry("delete stations", () =>
    prisma.pollingStation.deleteMany({ where: { electionId } }),
  );

  await withRetry("camps", () =>
    prisma.partyCamp.createMany({
      data: [
        {
          electionId,
          name: "Alliance",
          shortName: "ALLIANCE",
          motto: "Together for students",
          color: "#d50000",
          flagBearerName: "Ismaila Fadera",
          isActive: true,
        },
        {
          electionId,
          name: "Coalition",
          shortName: "COALITION",
          motto: "Progress with purpose",
          color: "#1565c0",
          flagBearerName: "Ousman A. Baldeh",
          isActive: true,
        },
      ],
    }),
  );

  const candidates = [];
  for (const c of CANDIDATES_2026) {
    candidates.push(
      await withRetry(`cand ${c.name}`, () =>
        prisma.candidate.create({
          data: {
            electionId,
            name: c.name,
            position: c.position,
            party: c.party,
            faculty: c.faculty,
            department: c.department,
            yearLevel: c.yearLevel,
            photoUrl: seedPhotoFor(c.name),
            shortManifesto: `${c.name} — student-first leadership.`,
            manifesto: `${c.name} stands for transparent union leadership and student welfare.`,
          },
        }),
      ),
    );
  }
  console.log("candidates", candidates.length);

  const stations: PollingStation[] = [];
  for (const faculty of FACULTIES_2026) {
    stations.push(
      await withRetry(`station ${faculty}`, () =>
        prisma.pollingStation.create({
          data: {
            electionId,
            name: faculty,
            location: faculty.includes("Law") ? "Kanifing" : "Faraba",
          },
        }),
      ),
    );
  }

  const voteTargets = candidates.map((c, i) => ({
    id: c.id,
    position: c.position,
    votes: (CANDIDATES_2026[i] as SeedCandidate).votes,
    name: c.name,
    party: c.party,
  }));

  const ballotRows = buildBallotsFromTotals({
    electionId,
    stations,
    candidates: voteTargets,
    prefix: "full-2026",
  });
  console.log("inserting", ballotRows.length, "ballots (full tallies)…");
  await createBallotsInChunks(ballotRows);

  // Snapshot the app understands (candidate vote map) — not the tiny legacy stub.
  const votesByCandidate: Record<string, number> = {};
  const snapCandidates = voteTargets.map((c) => {
    votesByCandidate[c.id] = c.votes;
    return { id: c.id, name: c.name, position: c.position, party: c.party, votes: c.votes };
  });
  const recordedTotalVotes = Math.max(
    ...Object.values(
      voteTargets.reduce<Record<string, number>>((acc, c) => {
        acc[c.position] = (acc[c.position] ?? 0) + c.votes;
        return acc;
      }, {}),
    ),
    0,
  );

  const snapshot = {
    electionId,
    electionYear: "2026",
    electionType: "UTGSU",
    status: "final",
    candidates: snapCandidates,
    recordedTotalVotes,
    approvedStationVoteTotalsByName: {},
    ballotCount: ballotRows.length,
  };
  const snapshotJson = JSON.stringify(snapshot);
  const snapshotHash = createHash("sha256").update(snapshotJson).digest("hex");

  const chairman = await prisma.adminUser.findFirst({
    where: { username: process.env.IEC_CHAIRMAN_USERNAME?.trim() || "admin" },
  });

  const ballotIds = (
    await prisma.ballot.findMany({
      where: { electionId },
      select: { id: true },
      orderBy: { castAt: "asc" },
    })
  ).map((b) => b.id);

  const release = await withRetry("release", () =>
    prisma.resultsRelease.create({
      data: {
        electionId,
        publishedById: chairman?.id ?? null,
        stationIdsJson: JSON.stringify(stations.map((s) => s.id)),
        maxBallots: null,
        perStationCapsJson: "{}",
        includedBallotIdsJson: JSON.stringify(ballotIds),
        ballotCount: ballotIds.length,
        snapshotJson,
        snapshotHash,
        note: "Full UTGSU 2026 restore (100% seed tallies)",
      },
    }),
  );

  await withRetry("publish election", () =>
    prisma.election.update({
      where: { id: electionId },
      data: {
        status: "closed",
        registeredVoters: 5200,
        requiresEligibleVoters: false,
        closesAt: new Date("2026-05-01T18:00:00.000Z"),
        resultsPublishedAt: release.createdAt,
        resultsSnapshotJson: snapshotJson,
        resultsSnapshotHash: snapshotHash,
      },
    }),
  );

  await withRetry("announcement", () =>
    prisma.announcement.create({
      data: {
        electionId,
        title: "2026 UTGSU results available",
        body: "Full candidate slate and final tallies for the 2026 UTGSU election.",
        type: "result",
        approvalStatus: "approved",
        createdByRole: "superadmin",
        createdByUsername: chairman?.username || "admin",
        approvedAt: new Date(),
        approvedBy: chairman?.username || "admin",
        date: new Date("2026-05-02T12:00:00.000Z"),
      },
    }),
  );

  // Spot-check president race
  const prez = snapCandidates.filter((c) => c.position === "President");
  console.log("President tallies:", prez);
  console.log("Done. ballots=", ballotRows.length, "candidates=", candidates.length);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
