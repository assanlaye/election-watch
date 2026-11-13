import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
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

const prisma = new PrismaClient();

async function createBallotsInChunks(
  rows: {
    electionId: string;
    stationId: string;
    voterKeyHash: string;
    selectionsJson: string;
    castAt: Date;
  }[],
) {
  const chunkSize = 400;
  for (let i = 0; i < rows.length; i += chunkSize) {
    await prisma.ballot.createMany({
      data: rows.slice(i, i + chunkSize),
    });
  }
}

/** Build ballots so per-candidate vote totals match the app snapshots. */
function buildBallotsFromTotals(params: {
  electionId: string;
  stations: { id: string; name: string }[];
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

/** Build 2025 ballots from per-station Excel tallies (same as the app). */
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
}) {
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
      const n = c.stations[stationName] ?? 0;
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

async function seedElection2026(
  chairmanUsername: string,
  organizationUnitId: string,
) {
  const closesAt = new Date();
  closesAt.setDate(closesAt.getDate() + 7);
  closesAt.setHours(18, 0, 0, 0);

  const election = await prisma.election.create({
    data: {
      title: "UTGSU",
      year: "2026",
      type: "UTGSU",
      organizationUnitId,
      status: "open",
      registeredVoters: 5200,
      // Past / seeded races stay ungated (IEC roster gate is for new elections only).
      requiresEligibleVoters: false,
      closesAt,
    },
  });

  await prisma.partyCamp.createMany({
    data: [
      {
        electionId: election.id,
        name: "Alliance",
        shortName: "ALLIANCE",
        motto: "Together for students",
        color: "#d50000",
        flagBearerName: "Ismaila Fadera",
        isActive: true,
      },
      {
        electionId: election.id,
        name: "Coalition",
        shortName: "COALITION",
        motto: "Progress with purpose",
        color: "#1565c0",
        flagBearerName: "Ousman A. Baldeh",
        isActive: true,
      },
    ],
  });

  const candidates = [];
  for (const c of CANDIDATES_2026) {
    candidates.push(
      await prisma.candidate.create({
        data: {
          electionId: election.id,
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
    );
  }

  const stations = [];
  for (const faculty of FACULTIES_2026) {
    stations.push(
      await prisma.pollingStation.create({
        data: {
          electionId: election.id,
          name: faculty,
          location: faculty.includes("Law") ? "Kanifing" : "Faraba",
        },
      }),
    );
  }

  const voteTargets = candidates.map((c, i) => ({
    id: c.id,
    position: c.position,
    votes: (CANDIDATES_2026[i] as SeedCandidate).votes,
  }));

  const ballotRows = buildBallotsFromTotals({
    electionId: election.id,
    stations,
    candidates: voteTargets,
    prefix: "seed-2026",
  });
  await createBallotsInChunks(ballotRows);

  await prisma.announcement.create({
    data: {
      electionId: election.id,
      title: "Online voting is open",
      body: "Cast your ballot in the Election Watch app using your UTG credentials.",
      type: "info",
      approvalStatus: "approved",
      createdByRole: "superadmin",
      createdByUsername: chairmanUsername,
      approvedAt: new Date(),
      approvedBy: chairmanUsername,
      date: new Date(),
    },
  });

  return { election, ballotCount: ballotRows.length };
}

async function seedElection2025(
  chairmanUsername: string,
  chairmanId: string,
  organizationUnitId: string,
) {
  const election = await prisma.election.create({
    data: {
      title: "UTGSU",
      year: "2025",
      type: "UTGSU",
      organizationUnitId,
      status: "closed",
      registeredVoters: 4500,
      requiresEligibleVoters: false,
      closesAt: new Date("2025-05-01T18:00:00.000Z"),
    },
  });

  await prisma.partyCamp.createMany({
    data: [
      {
        electionId: election.id,
        name: "Alliance",
        shortName: "ALLIANCE",
        motto: "Unity for student progress",
        color: "#d50000",
        flagBearerName: "Muhammed Ngallan",
        isActive: true,
      },
      {
        electionId: election.id,
        name: "Coalition",
        shortName: "COALITION",
        motto: "Practical student advocacy",
        color: "#1565c0",
        flagBearerName: "Ebrima Touray",
        isActive: true,
      },
    ],
  });

  const candidates = [];
  for (const c of CANDIDATES_2025 as SeedCandidate2025[]) {
    const votes = Object.values(c.stations).reduce((s, n) => s + (n || 0), 0);
    candidates.push(
      await prisma.candidate.create({
        data: {
          electionId: election.id,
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
    );
    void votes;
  }

  const stations = [];
  for (const name of STATIONS_2025) {
    stations.push(
      await prisma.pollingStation.create({
        data: {
          electionId: election.id,
          name,
          location: name === "Kanifing" || name === "Brikama" ? name : "Faraba",
        },
      }),
    );
  }
  const stationsByName = new Map(stations.map((s) => [s.name, s.id]));

  const ballotRows = buildBallotsFromStations({
    electionId: election.id,
    stationsByName,
    candidates: candidates.map((c, i) => ({
      id: c.id,
      position: c.position,
      stations: (CANDIDATES_2025[i] as SeedCandidate2025).stations,
    })),
    stationKeys: STATIONS_2025,
    prefix: "seed-2025",
  });
  await createBallotsInChunks(ballotRows);

  const ballotIds = (
    await prisma.ballot.findMany({
      where: { electionId: election.id },
      select: { id: true },
      orderBy: { castAt: "asc" },
    })
  ).map((b) => b.id);

  const snapshot = {
    electionId: election.id,
    year: "2025",
    ballotCount: ballotIds.length,
  };
  const snapshotHash = createHash("sha256")
    .update(JSON.stringify(snapshot))
    .digest("hex");

  const release = await prisma.resultsRelease.create({
    data: {
      electionId: election.id,
      publishedById: chairmanId,
      stationIdsJson: JSON.stringify(stations.map((s) => s.id)),
      maxBallots: null,
      perStationCapsJson: "{}",
      includedBallotIdsJson: JSON.stringify(ballotIds),
      ballotCount: ballotIds.length,
      snapshotJson: JSON.stringify(snapshot),
      snapshotHash,
      note: "Seeded final 2025 results (app snapshot)",
    },
  });

  await prisma.election.update({
    where: { id: election.id },
    data: {
      resultsPublishedAt: release.createdAt,
      resultsSnapshotJson: release.snapshotJson,
      resultsSnapshotHash: snapshotHash,
    },
  });

  await prisma.announcement.create({
    data: {
      electionId: election.id,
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
  });

  return { election, ballotCount: ballotRows.length };
}

async function seedElectionITCA2026(
  itcaUsername: string,
  organizationUnitId: string,
) {
  const closesAt = new Date();
  closesAt.setDate(closesAt.getDate() + 7);
  closesAt.setHours(18, 0, 0, 0);

  const election = await prisma.election.create({
    data: {
      title: "ITCA",
      year: "2026",
      type: "ITCA",
      organizationUnitId,
      status: "open",
      registeredVoters: 800,
      // Seeded demo race — leave ungated like past UTGSU elections.
      requiresEligibleVoters: false,
      closesAt,
    },
  });

  await prisma.partyCamp.createMany({
    data: [
      {
        electionId: election.id,
        name: "Team Dynamic",
        shortName: "DYNAMIC",
        motto: "Dynamic for students",
        color: "#d50000",
        flagBearerName: "Awa Ceesay",
        isActive: true,
      },
      {
        electionId: election.id,
        name: "Innovation and Excellence Team",
        shortName: "IET",
        motto: "Innovation and excellence",
        color: "#1565c0",
        flagBearerName: "Lamin Jallow",
        isActive: true,
      },
    ],
  });

  const itcaCandidates = [
    {
      name: "Awa Ceesay",
      position: "President",
      party: "Team Dynamic",
      votes: 312,
    },
    {
      name: "Lamin Jallow",
      position: "President",
      party: "Innovation and Excellence Team",
      votes: 278,
    },
    {
      name: "Fatou Njie",
      position: "Vice President",
      party: "Team Dynamic",
      votes: 295,
    },
    {
      name: "Omar Bah",
      position: "Vice President",
      party: "Innovation and Excellence Team",
      votes: 260,
    },
    {
      name: "Mariama Touray",
      position: "Secretary General",
      party: "Team Dynamic",
      votes: 301,
    },
    {
      name: "Ebrima Sowe",
      position: "Secretary General",
      party: "Innovation and Excellence Team",
      votes: 244,
    },
  ] as const;

  const candidates = [];
  for (const c of itcaCandidates) {
    candidates.push(
      await prisma.candidate.create({
        data: {
          electionId: election.id,
          name: c.name,
          position: c.position,
          party: c.party,
          faculty: "School of Information, Technology & Communications",
          department: "Computer Science",
          yearLevel: "Year 3",
          photoUrl: seedPhotoFor(c.name),
          shortManifesto: `${c.name} — ITCA student-first leadership.`,
          manifesto: `${c.name} stands for transparent ITCA leadership and tech student welfare.`,
        },
      }),
    );
  }

  const station = await prisma.pollingStation.create({
    data: {
      electionId: election.id,
      name: "ITCA Faraba",
      location: "Faraba",
    },
  });

  const voteTargets = candidates.map((c, i) => ({
    id: c.id,
    position: c.position,
    votes: itcaCandidates[i]!.votes,
  }));

  const ballotRows = buildBallotsFromTotals({
    electionId: election.id,
    stations: [station],
    candidates: voteTargets,
    prefix: "seed-itca-2026",
  });
  await createBallotsInChunks(ballotRows);

  await prisma.announcement.create({
    data: {
      electionId: election.id,
      title: "ITCA online voting is open",
      body: "ITCA members can cast ballots in the Election Watch app for ITCA and UTGSU.",
      type: "info",
      approvalStatus: "approved",
      createdByRole: "superadmin",
      createdByUsername: itcaUsername,
      approvedAt: new Date(),
      approvedBy: itcaUsername,
      date: new Date(),
    },
  });

  return { election, ballotCount: ballotRows.length };
}

async function main() {
  await prisma.ballot.deleteMany();
  await prisma.resultsRelease.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.candidate.deleteMany();
  await prisma.announcement.deleteMany();
  await prisma.partyCamp.deleteMany();
  await prisma.pollingStation.deleteMany();
  await prisma.election.deleteMany();
  await prisma.adminAssignment.deleteMany();
  await prisma.organizationUnit.deleteMany();
  await prisma.adminUser.deleteMany();

  const chairmanUser =
    process.env.IEC_CHAIRMAN_USERNAME?.trim() || "admin";
  const chairmanPass =
    process.env.IEC_CHAIRMAN_PASSWORD?.trim() || "admin123";

  const utgsuUnit = await prisma.organizationUnit.create({
    data: {
      code: "UTGSU",
      name: "University of The Gambia Students' Union",
      kind: "union",
    },
  });
  const itcaUnit = await prisma.organizationUnit.create({
    data: {
      code: "ITCA",
      name: "Information Technology & Communications Association",
      kind: "association",
    },
  });

  const chairman = await prisma.adminUser.create({
    data: {
      username: chairmanUser,
      passwordHash: await bcrypt.hash(chairmanPass, 10),
      role: "chairman",
    },
  });

  // UTGSU admin is scoped to UTGSU only — cannot manage ITCA elections.
  await prisma.adminAssignment.create({
    data: {
      adminId: chairman.id,
      unitId: utgsuUnit.id,
      role: "unit_admin",
      isActive: true,
    },
  });

  const itcaAdmin = await prisma.adminUser.create({
    data: {
      username: "itca",
      passwordHash: await bcrypt.hash("itca123", 10),
      role: "unit_admin",
    },
  });

  // ITCA admin is scoped to ITCA only — cannot manage UTGSU elections.
  await prisma.adminAssignment.create({
    data: {
      adminId: itcaAdmin.id,
      unitId: itcaUnit.id,
      role: "unit_admin",
      isActive: true,
    },
  });

  const y2026 = await seedElection2026(chairman.username, utgsuUnit.id);
  const y2025 = await seedElection2025(
    chairman.username,
    chairman.id,
    utgsuUnit.id,
  );
  const itca2026 = await seedElectionITCA2026(itcaAdmin.username, itcaUnit.id);

  console.log("Seed complete — aligned with app snapshots.");
  console.log(`  Chairman: ${chairmanUser} / ${chairmanPass}`);
  console.log(`  ITCA admin: itca / itca123`);
  console.log(
    `  UTGSU 2026: ${y2026.election.title} (${y2026.ballotCount} ballots, open/live)`,
  );
  console.log(
    `  UTGSU 2025: ${y2025.election.title} (${y2025.ballotCount} ballots, closed/published)`,
  );
  console.log(
    `  ITCA 2026: ${itca2026.election.title} (${itca2026.ballotCount} ballots, open/live)`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
