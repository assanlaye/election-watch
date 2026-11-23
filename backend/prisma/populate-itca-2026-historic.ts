/**
 * Historic ITCA 2026 results (Team Dynamic / Innovation and Excellence).
 * Usage: npx tsx prisma/populate-itca-2026-historic.ts
 */
import { PrismaClient } from "@prisma/client";
import { createHash } from "crypto";

import { seedPhotoFor } from "../src/lib/candidatePhotos";

const prisma = new PrismaClient();

const FACULTY = "School of Information, Technology & Communications";
/** Valid votes + invalid ballots for every contested seat. */
const TOTAL_CAST = 313;

type Person = {
  name: string;
  votes: number;
  gender?: "Male" | "Female";
  yearLevel?: string;
  department?: string;
};

type Row = {
  position: string;
  blue: Person;
  red: Person;
  invalid: number;
};

/** Past ITCA 2026 station returns — `red` = Team Dynamic, `blue` = Innovation and Excellence. */
const RESULTS: Row[] = [
  {
    position: "President",
    blue: {
      name: "Ebrima Mbye",
      votes: 113,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    red: {
      name: "Sulayman Colley",
      votes: 199,
      gender: "Male",
      yearLevel: "4th year",
      department: "Information Systems",
    },
    invalid: 1,
  },
  {
    position: "Vice President",
    blue: {
      name: "Divinehelp Ezeh",
      votes: 105,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    red: {
      name: "Fatou Samba",
      votes: 203,
      gender: "Female",
      yearLevel: "4th year",
      department: "Information Systems",
    },
    invalid: 5,
  },
  {
    position: "Secretary General",
    blue: {
      name: "Goodness Adewuyi",
      votes: 66,
      gender: "Female",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    red: {
      name: "Sidat Janka",
      votes: 242,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    invalid: 5,
  },
  {
    // IPRO on the ballot paper
    position: "Information & Communications Minister",
    blue: {
      name: "Bubacarr Bah",
      votes: 131,
      gender: "Male",
      yearLevel: "3rd year",
      department: "Information Systems",
    },
    red: {
      name: "Sulayman Sowe",
      votes: 177,
      gender: "Male",
      yearLevel: "3rd year",
      department: "Computer Science",
    },
    invalid: 5,
  },
  {
    position: "Finance Minister",
    blue: {
      name: "Sirre Mohammed Taal",
      votes: 100,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    red: {
      name: "Abdul Kudus Jallow",
      votes: 203,
      gender: "Male",
      yearLevel: "4th year",
      department: "Information Systems",
    },
    invalid: 10,
  },
  {
    position: "Project Director",
    blue: {
      name: "Jordan Nwabuike",
      votes: 85,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    red: {
      name: "Yahya Sarr",
      votes: 220,
      gender: "Male",
      yearLevel: "4th year",
      department: "Information Systems",
    },
    invalid: 8,
  },
  {
    position: "Education & Research Minister",
    blue: {
      name: "Cherno Basiru Jallow",
      votes: 63,
      gender: "Male",
      yearLevel: "2nd year",
      department: "Computer Science",
    },
    red: {
      name: "Mamadou Bah",
      votes: 247,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    invalid: 3,
  },
  {
    // Ballot label: Welfare & Logistics
    position: "Welfare & Logistics Minister",
    blue: {
      name: "Joshua Achebe",
      votes: 85,
      gender: "Male",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    red: {
      name: "Rohey M Touray",
      votes: 217,
      gender: "Female",
      yearLevel: "3rd year",
      department: "Computer Science",
    },
    invalid: 11,
  },
  {
    position: "Gender & Health Minister",
    blue: {
      name: "Aminata Jallow",
      votes: 128,
      gender: "Female",
      yearLevel: "3rd year",
      department: "Information Systems",
    },
    red: {
      name: "Emma Bangura",
      votes: 177,
      gender: "Female",
      yearLevel: "4th year",
      department: "Computer Science",
    },
    invalid: 8,
  },
];

/** Sole candidates — appear on Candidates/Results as Unopposed, not on the ballot. */
const UNOPPOSED: {
  position: string;
  name: string;
  party: "Team Dynamic" | "Innovation and Excellence";
  gender: "Male" | "Female";
  yearLevel: string;
  department: string;
  photoUrl: string;
}[] = [
  {
    position: "Auditor General",
    name: "Abdulkarim Bah",
    party: "Team Dynamic",
    gender: "Male",
    yearLevel: "4th year",
    department: "Information Systems",
    photoUrl:
      "/candidates_profiles/itca/teamdynamic/abdulkarim_bah_team_dynamic.jpg",
  },
  {
    position: "Sports Minister",
    name: "Fatou Begaye Paneh",
    party: "Team Dynamic",
    gender: "Female",
    yearLevel: "4th year",
    department: "Computer Science",
    photoUrl:
      "/candidates_profiles/itca/teamdynamic/fatou_begaye_paneh_team_dynamic.jpg",
  },
];

async function withRetry<T>(label: string, fn: () => Promise<T>, attempts = 6): Promise<T> {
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

function buildBallots(params: {
  electionId: string;
  stationId: string;
  candidates: { id: string; position: string; votes: number }[];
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
  const rows = [];
  for (let i = 0; i < ballotCount; i++) {
    const selections: Record<string, string> = {};
    for (const [position, queue] of queues) {
      if (i < queue.length) selections[position] = queue[i]!;
    }
    rows.push({
      electionId: params.electionId,
      stationId: params.stationId,
      voterKeyHash: `itca-2026-${i}`,
      selectionsJson: JSON.stringify(selections),
      castAt: new Date(Date.now() - (ballotCount - i) * 1000),
    });
  }
  return rows;
}

async function main() {
  await prisma.$connect();

  const unit = await withRetry("ITCA unit", () =>
    prisma.organizationUnit.findFirst({ where: { code: "ITCA" } }),
  );
  if (!unit) throw new Error("ITCA OrganizationUnit missing — seed admins first");

  let election = await withRetry("find election", () =>
    prisma.election.findFirst({
      where: {
        year: "2026",
        OR: [{ type: "ITCA" }, { title: "ITCA" }],
      },
    }),
  );

  if (!election) {
    election = await withRetry("create election", () =>
      prisma.election.create({
        data: {
          title: "ITCA",
          year: "2026",
          type: "ITCA",
          organizationUnitId: unit.id,
          status: "closed",
          registeredVoters: 0,
          requiresEligibleVoters: false,
          closesAt: new Date("2026-05-01T18:00:00.000Z"),
        },
      }),
    );
    console.log("Created ITCA 2026", election.id);
  } else {
    console.log("Using existing ITCA 2026", election.id);
    await withRetry("clear ballots", () =>
      prisma.ballot.deleteMany({ where: { electionId: election!.id } }),
    );
    await withRetry("clear releases", () =>
      prisma.resultsRelease.deleteMany({ where: { electionId: election!.id } }),
    );
    await withRetry("clear announcements", () =>
      prisma.announcement.deleteMany({ where: { electionId: election!.id } }),
    );
    await withRetry("clear candidates", () =>
      prisma.candidate.deleteMany({ where: { electionId: election!.id } }),
    );
    await withRetry("clear camps", () =>
      prisma.partyCamp.deleteMany({ where: { electionId: election!.id } }),
    );
    await withRetry("clear stations", () =>
      prisma.pollingStation.deleteMany({ where: { electionId: election!.id } }),
    );
  }

  const electionId = election.id;

  await withRetry("camps", () =>
    prisma.partyCamp.createMany({
      data: [
        {
          electionId,
          name: "Team Dynamic",
          shortName: "DYNAMIC",
          motto: "ITCA Team Dynamic",
          color: "#d50000",
          flagBearerName: "Sulayman Colley",
          isActive: true,
        },
        {
          electionId,
          name: "Innovation and Excellence",
          shortName: "Excellence",
          motto: "ITCA Innovation and Excellence",
          color: "#1565c0",
          flagBearerName: "Ebrima Mbye",
          isActive: true,
        },
      ],
    }),
  );

  const created: {
    id: string;
    name: string;
    position: string;
    party: string;
    votes: number;
  }[] = [];

  for (const row of RESULTS) {
    for (const side of [
      { party: "Innovation and Excellence", ...row.blue },
      { party: "Team Dynamic", ...row.red },
    ] as const) {
      const c = await withRetry(`cand ${side.name}`, () =>
        prisma.candidate.create({
          data: {
            electionId,
            name: side.name,
            position: row.position,
            party: side.party,
            faculty: FACULTY,
            department: side.department ?? "—",
            yearLevel: side.yearLevel ?? "",
            gender: side.gender ?? "",
            photoUrl: seedPhotoFor(side.name),
            shortManifesto: `${side.name} — ITCA 2026 (${side.party}).`,
            manifesto: `${side.name} contested ${row.position} for ${side.party} in the 2026 ITCA election.`,
          },
        }),
      );
      created.push({
        id: c.id,
        name: c.name,
        position: c.position,
        party: c.party,
        votes: side.votes,
      });
    }
  }

  for (const u of UNOPPOSED) {
    await withRetry(`unopposed ${u.name}`, () =>
      prisma.candidate.create({
        data: {
          electionId,
          name: u.name,
          position: u.position,
          party: u.party,
          faculty: FACULTY,
          department: u.department,
          yearLevel: u.yearLevel,
          gender: u.gender,
          unopposed: true,
          photoUrl: u.photoUrl,
          shortManifesto: `${u.name} — ITCA 2026 (${u.party}, unopposed).`,
          manifesto: `${u.name} was returned unopposed for ${u.position} with ${u.party} in the 2026 ITCA election.`,
        },
      }),
    );
  }

  const station = await withRetry("station", () =>
    prisma.pollingStation.create({
      data: {
        electionId,
        name: "ITCA",
        location: "Kanifing",
      },
    }),
  );

  const ballotRows = buildBallots({
    electionId,
    stationId: station.id,
    candidates: created.map((c) => ({
      id: c.id,
      position: c.position,
      votes: c.votes,
    })),
  });

  console.log("Inserting", ballotRows.length, "ballots…");
  const chunk = 150;
  for (let i = 0; i < ballotRows.length; i += chunk) {
    const slice = ballotRows.slice(i, i + chunk);
    await withRetry(`ballots ${i}`, () =>
      prisma.ballot.createMany({ data: slice }),
    );
  }

  const byPos = new Map<string, number>();
  for (const c of created) {
    byPos.set(c.position, (byPos.get(c.position) ?? 0) + c.votes);
  }
  for (const row of RESULTS) {
    const valid = (byPos.get(row.position) ?? 0);
    if (valid + row.invalid !== TOTAL_CAST) {
      throw new Error(
        `${row.position}: valid ${valid} + invalid ${row.invalid} ≠ ${TOTAL_CAST}`,
      );
    }
  }
  const recordedTotalVotes = Math.max(...byPos.values(), 0);
  // Headline invalid = turnout − max valid seat (each seat totals 313).
  const recordedInvalidVotes = Math.max(0, TOTAL_CAST - recordedTotalVotes);

  const snapCandidates = created.map((c) => ({
    id: c.id,
    name: c.name,
    position: c.position,
    party: c.party,
    votes: c.votes,
  }));

  const snapshot = {
    electionId,
    electionYear: "2026",
    electionType: "ITCA",
    status: "final",
    candidates: snapCandidates,
    recordedTotalVotes,
    recordedInvalidVotes,
    approvedStationVoteTotalsByName: { ITCA: recordedTotalVotes },
    ballotCount: ballotRows.length,
    invalidByPosition: Object.fromEntries(
      RESULTS.map((r) => [r.position, r.invalid]),
    ),
  };
  const snapshotJson = JSON.stringify(snapshot);
  const snapshotHash = createHash("sha256").update(snapshotJson).digest("hex");

  const chairman = await prisma.adminUser.findFirst({
    where: { username: process.env.IEC_CHAIRMAN_USERNAME?.trim() || "admin" },
  });
  const itcaAdmin = await prisma.adminUser.findFirst({
    where: { username: "itca" },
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
        publishedById: itcaAdmin?.id ?? chairman?.id ?? null,
        stationIdsJson: JSON.stringify([station.id]),
        maxBallots: null,
        perStationCapsJson: "{}",
        includedBallotIdsJson: JSON.stringify(ballotIds),
        ballotCount: ballotIds.length,
        snapshotJson,
        snapshotHash,
        note: "Historic ITCA 2026 station returns",
      },
    }),
  );

  // registeredVoters = app signups only (AppSignup audits) — never ballot turnout.
  const signupCount = await prisma.auditLog.count({
    where: {
      action: "voter.app_signup",
      entityType: "AppSignup",
      entityId: { startsWith: `${electionId}:` },
    },
  });

  await withRetry("publish", () =>
    prisma.election.update({
      where: { id: electionId },
      data: {
        status: "closed",
        registeredVoters: signupCount,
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
        title: "ITCA 2026 results archived",
        body: "Official ITCA 2026 election results are available in Election Watch.",
        type: "result",
        approvalStatus: "approved",
        createdByRole: "unit_admin",
        createdByUsername: itcaAdmin?.username || "itca",
        approvedAt: new Date(),
        approvedBy: itcaAdmin?.username || "itca",
        date: new Date("2026-05-02T12:00:00.000Z"),
      },
    }),
  );

  console.log("\nITCA 2026 historic data ready:");
  console.log("  candidates", created.length);
  console.log("  ballots", ballotRows.length);
  console.log("  valid (max seat)", recordedTotalVotes);
  console.log("  invalid (headline)", recordedInvalidVotes);
  console.log("  registeredVoters (app signups)", signupCount);
  console.log(
    "  President:",
    snapCandidates.filter((c) => c.position === "President"),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
