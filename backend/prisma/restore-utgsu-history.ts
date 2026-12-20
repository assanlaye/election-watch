/**
 * Restore UTGSU 2025 + 2026 candidates/camps/stations/ballots onto existing
 * election rows (does NOT wipe 2027 or admins).
 *
 * Usage: npx tsx prisma/restore-utgsu-history.ts
 */
import { PrismaClient, type PollingStation } from "@prisma/client";
import { createHash } from "crypto";

import { seedPhotoFor } from "../src/lib/candidatePhotos";
import {
  CANDIDATES_2025,
  CANDIDATES_2026,
  FACULTIES_2026,
  STATIONS_2025,
  type SeedCandidate,
  type SeedCandidate2025,
} from "./seedSnapshots";

const prisma = new PrismaClient({
  datasources: {
    db: { url: process.env.DATABASE_URL },
  },
});

async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 5): Promise<T> {
  let last: unknown;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(`[retry ${i}/${attempts}] ${label}: ${msg.split("\n")[0]}`);
      await new Promise((r) => setTimeout(r, 2000 * i));
      try {
        await prisma.$connect();
      } catch {
        /* ignore */
      }
    }
  }
  throw last;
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
  const chunkSize = 200;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    await withRetry(`ballots ${i}-${i + slice.length}`, () =>
      prisma.ballot.createMany({ data: slice }),
    );
    if ((i / chunkSize) % 10 === 0) {
      console.log(`  ballots ${Math.min(i + chunkSize, rows.length)}/${rows.length}`);
    }
  }
}

function buildBallotsFromTotals(params: {
  electionId: string;
  stations: { id: string; name: string }[];
  candidates: { id: string; position: string; votes: number }[];
  prefix: string;
  /** Scale vote totals down so Render can ingest without dropping the connection. */
  scale?: number;
}) {
  const scale = params.scale ?? 1;
  const byPosition = new Map<string, { id: string; votes: number }[]>();
  for (const c of params.candidates) {
    const list = byPosition.get(c.position) ?? [];
    list.push({ id: c.id, votes: Math.max(0, Math.round(c.votes * scale)) });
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

function buildBallotsFromStations(params: {
  electionId: string;
  stationsByName: Map<string, string>;
  candidates: {
    id: string;
    position: string;
    stations: Record<string, number>;
  }[];
  stationKeys: readonly string[];
  prefix: string;
  scale?: number;
}) {
  const scale = params.scale ?? 1;
  const rows: {
    electionId: string;
    stationId: string;
    voterKeyHash: string;
    selectionsJson: string;
    castAt: Date;
  }[] = [];
  let seq = 0;

  for (const stationName of params.stationKeys) {
    const stationId = params.stationsByName.get(stationName);
    if (!stationId) continue;

    const byPosition = new Map<string, string[]>();
    let stationBallots = 0;
    for (const c of params.candidates) {
      const n = Math.max(
        0,
        Math.round((c.stations[stationName] ?? 0) * scale),
      );
      if (n <= 0) continue;
      const queue = byPosition.get(c.position) ?? [];
      for (let i = 0; i < n; i++) queue.push(c.id);
      byPosition.set(c.position, queue);
      if (c.position === "President") stationBallots += n;
    }
    if (stationBallots === 0) {
      for (const queue of byPosition.values()) {
        stationBallots = Math.max(stationBallots, queue.length);
      }
    }

    for (let i = 0; i < stationBallots; i++) {
      const selections: Record<string, string> = {};
      for (const [position, queue] of byPosition) {
        if (i < queue.length) selections[position] = queue[i]!;
      }
      rows.push({
        electionId: params.electionId,
        stationId,
        voterKeyHash: `${params.prefix}-${stationName}-${seq++}`,
        selectionsJson: JSON.stringify(selections),
        castAt: new Date(Date.now() - seq * 1000),
      });
    }
  }

  return rows;
}

async function clearElectionChildren(electionId: string) {
  console.log(`Clearing children for ${electionId}…`);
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
}

async function restore2026(electionId: string, chairmanUsername: string) {
  console.log("\n=== Restoring UTGSU 2026 ===");
  await clearElectionChildren(electionId);

  await withRetry("update election 2026", () =>
    prisma.election.update({
      where: { id: electionId },
      data: {
        status: "closed",
        registeredVoters: 5200,
        requiresEligibleVoters: false,
        resultsPublishedAt: null,
        resultsSnapshotJson: null,
        resultsSnapshotHash: null,
        closesAt: new Date("2026-05-01T18:00:00.000Z"),
      },
    }),
  );

  await withRetry("camps 2026", () =>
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
      await withRetry(`candidate ${c.name}`, () =>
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
  console.log(`  candidates: ${candidates.length}`);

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

  // ~10% of live tallies keeps proportions without a huge Render insert.
  const ballotRows = buildBallotsFromTotals({
    electionId,
    stations,
    candidates: candidates.map((c, i) => ({
      id: c.id,
      position: c.position,
      votes: (CANDIDATES_2026[i] as SeedCandidate).votes,
    })),
    prefix: "restore-2026",
    scale: 0.1,
  });
  console.log(`  inserting ${ballotRows.length} ballots…`);
  await createBallotsInChunks(ballotRows);

  const chairman = await prisma.adminUser.findFirst({
    where: { username: chairmanUsername },
  });
  const ballotIds = (
    await prisma.ballot.findMany({
      where: { electionId },
      select: { id: true },
      orderBy: { castAt: "asc" },
    })
  ).map((b) => b.id);

  const snapshot = {
    electionId,
    year: "2026",
    ballotCount: ballotIds.length,
  };
  const snapshotHash = createHash("sha256")
    .update(JSON.stringify(snapshot))
    .digest("hex");

  const release = await withRetry("publish 2026", () =>
    prisma.resultsRelease.create({
      data: {
        electionId,
        publishedById: chairman?.id ?? null,
        stationIdsJson: JSON.stringify(stations.map((s) => s.id)),
        maxBallots: null,
        perStationCapsJson: "{}",
        includedBallotIdsJson: JSON.stringify(ballotIds),
        ballotCount: ballotIds.length,
        snapshotJson: JSON.stringify(snapshot),
        snapshotHash,
        note: "Restored 2026 UTGSU snapshot",
      },
    }),
  );

  await withRetry("mark published 2026", () =>
    prisma.election.update({
      where: { id: electionId },
      data: {
        resultsPublishedAt: release.createdAt,
        resultsSnapshotJson: release.snapshotJson,
        resultsSnapshotHash: snapshotHash,
      },
    }),
  );

  await withRetry("announcement 2026", () =>
    prisma.announcement.create({
      data: {
        electionId,
        title: "2026 UTGSU results available",
        body: "Candidate slate and results for the 2026 UTGSU election are available in Election Watch.",
        type: "result",
        approvalStatus: "approved",
        createdByRole: "superadmin",
        createdByUsername: chairmanUsername,
        approvedAt: new Date(),
        approvedBy: chairmanUsername,
        date: new Date("2026-05-02T12:00:00.000Z"),
      },
    }),
  );

  console.log(`  done 2026 (${ballotRows.length} ballots, published)`);
}

async function restore2025(electionId: string, chairmanUsername: string) {
  console.log("\n=== Restoring UTGSU 2025 ===");
  await clearElectionChildren(electionId);

  await withRetry("update election 2025", () =>
    prisma.election.update({
      where: { id: electionId },
      data: {
        status: "closed",
        registeredVoters: 4500,
        requiresEligibleVoters: false,
        resultsPublishedAt: null,
        resultsSnapshotJson: null,
        resultsSnapshotHash: null,
        closesAt: new Date("2025-05-01T18:00:00.000Z"),
      },
    }),
  );

  await withRetry("camps 2025", () =>
    prisma.partyCamp.createMany({
      data: [
        {
          electionId,
          name: "Alliance",
          shortName: "ALLIANCE",
          motto: "Unity for student progress",
          color: "#d50000",
          flagBearerName: "Muhammed Ngallan",
          isActive: true,
        },
        {
          electionId,
          name: "Coalition",
          shortName: "COALITION",
          motto: "Practical student advocacy",
          color: "#1565c0",
          flagBearerName: "Ebrima Touray",
          isActive: true,
        },
      ],
    }),
  );

  const candidates = [];
  for (const c of CANDIDATES_2025 as SeedCandidate2025[]) {
    candidates.push(
      await withRetry(`candidate ${c.name}`, () =>
        prisma.candidate.create({
          data: {
            electionId,
            name: c.name,
            position: c.position,
            party: c.party,
            faculty: "—",
            department: "—",
            yearLevel: "2025",
            photoUrl: seedPhotoFor(c.name),
            shortManifesto: `${c.party} candidate for ${c.position} (UTGSU 2025).`,
            manifesto: `${c.name} contested the ${c.position} race for ${c.party} in the 2025 UTGSU election.`,
          },
        }),
      ),
    );
  }
  console.log(`  candidates: ${candidates.length}`);

  const stations: PollingStation[] = [];
  for (const name of STATIONS_2025) {
    stations.push(
      await withRetry(`station ${name}`, () =>
        prisma.pollingStation.create({
          data: {
            electionId,
            name,
            location:
              name === "Kanifing" || name === "Brikama" ? name : "Faraba",
          },
        }),
      ),
    );
  }
  const stationsByName = new Map(stations.map((s) => [s.name, s.id]));

  const ballotRows = buildBallotsFromStations({
    electionId,
    stationsByName,
    candidates: candidates.map((c, i) => ({
      id: c.id,
      position: c.position,
      stations: (CANDIDATES_2025[i] as SeedCandidate2025).stations,
    })),
    stationKeys: STATIONS_2025,
    prefix: "restore-2025",
    scale: 0.1,
  });
  console.log(`  inserting ${ballotRows.length} ballots…`);
  await createBallotsInChunks(ballotRows);

  const chairman = await prisma.adminUser.findFirst({
    where: { username: chairmanUsername },
  });
  const ballotIds = (
    await prisma.ballot.findMany({
      where: { electionId },
      select: { id: true },
      orderBy: { castAt: "asc" },
    })
  ).map((b) => b.id);

  const snapshot = {
    electionId,
    year: "2025",
    ballotCount: ballotIds.length,
  };
  const snapshotHash = createHash("sha256")
    .update(JSON.stringify(snapshot))
    .digest("hex");

  const release = await withRetry("publish 2025", () =>
    prisma.resultsRelease.create({
      data: {
        electionId,
        publishedById: chairman?.id ?? null,
        stationIdsJson: JSON.stringify(stations.map((s) => s.id)),
        maxBallots: null,
        perStationCapsJson: "{}",
        includedBallotIdsJson: JSON.stringify(ballotIds),
        ballotCount: ballotIds.length,
        snapshotJson: JSON.stringify(snapshot),
        snapshotHash,
        note: "Restored 2025 UTGSU snapshot",
      },
    }),
  );

  await withRetry("mark published 2025", () =>
    prisma.election.update({
      where: { id: electionId },
      data: {
        resultsPublishedAt: release.createdAt,
        resultsSnapshotJson: release.snapshotJson,
        resultsSnapshotHash: snapshotHash,
      },
    }),
  );

  await withRetry("announcement 2025", () =>
    prisma.announcement.create({
      data: {
        electionId,
        title: "2025 UTGSU election results archived",
        body: "Final station tallies from the 2025 UTGSU election are available for viewing in Election Watch.",
        type: "result",
        approvalStatus: "approved",
        createdByRole: "superadmin",
        createdByUsername: chairmanUsername,
        approvedAt: new Date(),
        approvedBy: chairmanUsername,
        date: new Date("2025-05-02T12:00:00.000Z"),
      },
    }),
  );

  console.log(`  done 2025 (${ballotRows.length} ballots, published)`);
}

async function main() {
  const chairmanUsername =
    process.env.IEC_CHAIRMAN_USERNAME?.trim() || "admin";

  await withRetry("connect", () => prisma.$connect());

  const elections = await withRetry("list elections", () =>
    prisma.election.findMany({
      where: {
        OR: [{ type: "UTGSU" }, { title: "UTGSU" }],
        year: { in: ["2025", "2026"] },
      },
      select: { id: true, year: true, status: true },
      orderBy: { year: "asc" },
    }),
  );

  console.log(
    "Found:",
    elections.map((e) => `${e.year} (${e.status})`).join(", ") || "(none)",
  );

  const y2025 = elections.find((e) => e.year === "2025");
  const y2026 = elections.find((e) => e.year === "2026");

  if (!y2025 || !y2026) {
    throw new Error(
      `Missing election rows. Have 2025=${Boolean(y2025)} 2026=${Boolean(y2026)}. Create them in admin first.`,
    );
  }

  await restore2025(y2025.id, chairmanUsername);
  await restore2026(y2026.id, chairmanUsername);

  const check = await prisma.election.findMany({
    where: { id: { in: [y2025.id, y2026.id] } },
    select: {
      year: true,
      status: true,
      resultsPublishedAt: true,
      _count: { select: { candidates: true, partyCamps: true, ballots: true } },
    },
  });
  console.log("\nVerify:", JSON.stringify(check, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
