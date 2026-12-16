#!/usr/bin/env node
/**
 * Seed deterministic synthetic election datasets A/B/C into the isolated local DB.
 *
 * Requires DATABASE_URL pointing at localhost (or reads phase-2a/results/local-db.env).
 * Refuses hosted/production URLs.
 *
 * Usage:
 *   node scripts/performance/phase-2a/seed-synthetic.mjs --dataset A
 *   node scripts/performance/phase-2a/seed-synthetic.mjs --dataset B
 *   node scripts/performance/phase-2a/seed-synthetic.mjs --dataset C
 *   node scripts/performance/phase-2a/seed-synthetic.mjs --dataset all
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { assertIsolatedDatabaseUrl } from "./lib/refuse-production-db.mjs";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../..");
const backend = path.join(root, "backend");
const resultsDir = path.join(root, "docs/performance-audit/phase-2a/results");

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL.trim();
  const envFile = path.join(resultsDir, "local-db.env");
  if (fs.existsSync(envFile)) {
    const line = fs
      .readFileSync(envFile, "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith("DATABASE_URL="));
    if (line) return line.slice("DATABASE_URL=".length).trim();
  }
  throw new Error("Set DATABASE_URL or run start-embedded-pg.mjs first");
}

const databaseUrl = loadDatabaseUrl();
assertIsolatedDatabaseUrl(databaseUrl);
process.env.DATABASE_URL = databaseUrl;

const { PrismaClient } = require(
  path.join(backend, "node_modules/@prisma/client"),
);
const bcrypt = require(path.join(backend, "node_modules/bcryptjs"));

const prisma = new PrismaClient();

const POSITIONS_A = ["President", "Vice President", "Treasurer"];
const POSITIONS_B = [
  "President",
  "Vice President",
  "Treasurer",
  "Secretary General",
  "PRO",
  "Sports",
  "Welfare",
  "Gender",
  "Environment",
  "Academic",
];

function hashVoterKey(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function tinyPngDataUrl() {
  // 1x1 PNG
  return "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
}

function parseArgs() {
  const idx = process.argv.indexOf("--dataset");
  const ds = (idx >= 0 ? process.argv[idx + 1] : "A") || "A";
  return ds.toUpperCase();
}

async function ensureAdmin() {
  const passwordHash = await bcrypt.hash("perf-admin-local-only", 10);
  const admin = await prisma.adminUser.upsert({
    where: { username: "perf_chairman" },
    update: { passwordHash, isActive: true, role: "chairman" },
    create: {
      username: "perf_chairman",
      passwordHash,
      role: "chairman",
      isActive: true,
    },
  });
  const unit = await prisma.organizationUnit.upsert({
    where: { code: "UTGSU" },
    update: { name: "UTG Students Union", isActive: true },
    create: {
      code: "UTGSU",
      name: "UTG Students Union",
      kind: "university",
      isActive: true,
    },
  });
  await prisma.organizationUnit.upsert({
    where: { code: "ITCA" },
    update: { name: "ITCA", isActive: true },
    create: {
      code: "ITCA",
      name: "ITCA",
      kind: "association",
      isActive: true,
    },
  });
  await prisma.adminAssignment.upsert({
    where: {
      adminId_unitId: { adminId: admin.id, unitId: unit.id },
    },
    update: { role: "university_chairman", isActive: true },
    create: {
      adminId: admin.id,
      unitId: unit.id,
      role: "university_chairman",
      isActive: true,
    },
  });
  return { admin, unit };
}

async function wipePerfElections() {
  const elections = await prisma.election.findMany({
    where: { title: { startsWith: "PERF-" } },
    select: { id: true },
  });
  for (const e of elections) {
    await prisma.ballot.deleteMany({ where: { electionId: e.id } });
    await prisma.eligibleVoter.deleteMany({ where: { electionId: e.id } });
    await prisma.candidate.deleteMany({ where: { electionId: e.id } });
    await prisma.partyCamp.deleteMany({ where: { electionId: e.id } });
    await prisma.pollingStation.deleteMany({ where: { electionId: e.id } });
    await prisma.announcement.deleteMany({ where: { electionId: e.id } });
    await prisma.resultsRelease.deleteMany({ where: { electionId: e.id } });
    await prisma.election.delete({ where: { id: e.id } });
  }
}

async function createElection({
  title,
  year,
  type,
  unitId,
  positions,
  candidatesPerPosition,
  stationNames,
  ballotCount,
  eligibleCount,
  partyNames,
}) {
  const election = await prisma.election.create({
    data: {
      title,
      year,
      type,
      organizationUnitId: unitId,
      status: "open",
      showLiveResultsToPublic: true,
      requiresEligibleVoters: false,
      registeredVoters: eligibleCount,
      closesAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
    },
  });

  const parties = [];
  for (const name of partyNames) {
    parties.push(
      await prisma.partyCamp.create({
        data: {
          electionId: election.id,
          name,
          shortName: name.slice(0, 12),
          motto: `${name} synthetic motto`,
          color: name.includes("Alliance") ? "#e11d48" : "#2563eb",
          logoDataUrl: tinyPngDataUrl(),
          isActive: true,
        },
      }),
    );
  }

  const stations = [];
  for (const name of stationNames) {
    stations.push(
      await prisma.pollingStation.create({
        data: {
          electionId: election.id,
          name,
          location: name,
        },
      }),
    );
  }

  const candidates = [];
  let n = 0;
  for (const position of positions) {
    for (let i = 0; i < candidatesPerPosition; i++) {
      const party = parties[i % parties.length];
      n += 1;
      candidates.push(
        await prisma.candidate.create({
          data: {
            electionId: election.id,
            name: `Perf Candidate ${n}`,
            position,
            party: party.name,
            faculty: "Synthetic Faculty",
            department: "Synthetic Dept",
            gender: i % 2 === 0 ? "Male" : "Female",
            yearLevel: "Year 3",
            photoUrl: tinyPngDataUrl(),
            shortManifesto: "Synthetic manifesto for performance tests.",
            manifesto: "Longer synthetic manifesto body for payload sizing.",
          },
        }),
      );
    }
  }

  // Eligible voters (synthetic mats)
  const mats = [];
  for (let i = 0; i < eligibleCount; i++) {
    const mat = String(20000000 + i).padStart(8, "0");
    mats.push(mat);
  }
  // batch create
  const batch = 500;
  for (let i = 0; i < mats.length; i += batch) {
    const slice = mats.slice(i, i + batch);
    await prisma.eligibleVoter.createMany({
      data: slice.map((matNumber) => ({
        electionId: election.id,
        matNumber,
      })),
      skipDuplicates: true,
    });
  }

  // Ballots — unique voter keys, valid selections for each position
  const byPosition = new Map();
  for (const c of candidates) {
    const list = byPosition.get(c.position) || [];
    list.push(c);
    byPosition.set(c.position, list);
  }

  const ballotRows = [];
  for (let i = 0; i < ballotCount; i++) {
    const selections = {};
    for (const position of positions) {
      const opts = byPosition.get(position) || [];
      const pick = opts[i % opts.length];
      if (pick) selections[position] = pick.id;
    }
    const station = stations[i % stations.length];
    ballotRows.push({
      electionId: election.id,
      stationId: station.id,
      voterKeyHash: hashVoterKey(`perf-voter:${title}:${i}`),
      selectionsJson: JSON.stringify(selections),
    });
  }
  for (let i = 0; i < ballotRows.length; i += batch) {
    await prisma.ballot.createMany({
      data: ballotRows.slice(i, i + batch),
      skipDuplicates: true,
    });
  }

  return {
    id: election.id,
    title,
    year,
    type,
    candidates: candidates.length,
    stations: stations.length,
    ballots: ballotCount,
    eligible: eligibleCount,
  };
}

async function seedA(unitId) {
  return createElection({
    title: "PERF-A-UTGSU",
    year: "2099",
    type: "UTGSU",
    unitId,
    positions: POSITIONS_A,
    candidatesPerPosition: 2, // 6 candidates — bump to ~10 with extras
    stationNames: ["SITC", "SBPA", "SASE"],
    ballotCount: 400,
    eligibleCount: 500,
    partyNames: ["Alliance", "Coalition"],
  }).then(async (base) => {
    // Add 4 more candidates to approach ~10
    const extras = ["Sports", "Welfare"];
    for (const position of extras) {
      for (const party of ["Alliance", "Coalition"]) {
        await prisma.candidate.create({
          data: {
            electionId: base.id,
            name: `Perf Extra ${position} ${party}`,
            position,
            party,
            photoUrl: tinyPngDataUrl(),
          },
        });
        base.candidates += 1;
      }
    }
    return { dataset: "A", elections: [base] };
  });
}

async function seedB(unitId) {
  const elections = [];
  for (let y = 0; y < 3; y++) {
    elections.push(
      await createElection({
        title: `PERF-B-UTGSU-${2090 + y}`,
        year: String(2090 + y),
        type: "UTGSU",
        unitId,
        positions: POSITIONS_B,
        candidatesPerPosition: 3, // 30 candidates
        stationNames: ["SITC", "SBPA", "SASE", "SOE", "LAW"],
        ballotCount: 1500,
        eligibleCount: Math.floor(5000 / 3) + (y === 0 ? 2 : 0),
        partyNames: ["Alliance", "Coalition", "Independent Bloc"],
      }),
    );
  }
  // top-up eligible toward 5000 on first election already split — track total
  return { dataset: "B", elections };
}

async function seedC(unitId) {
  const itca = await prisma.organizationUnit.findUnique({
    where: { code: "ITCA" },
  });
  const elections = [];
  elections.push(
    await createElection({
      title: "PERF-C-UTGSU",
      year: "2088",
      type: "UTGSU",
      unitId,
      positions: POSITIONS_B,
      candidatesPerPosition: 3,
      stationNames: ["SITC", "SBPA", "SASE", "SOE", "LAW", "MED"],
      ballotCount: 8000,
      eligibleCount: 10000,
      partyNames: ["Alliance", "Coalition"],
    }),
  );
  elections.push(
    await createElection({
      title: "PERF-C-ITCA",
      year: "2088",
      type: "ITCA",
      unitId: itca.id,
      positions: ["President", "Vice President", "Secretary"],
      candidatesPerPosition: 2,
      stationNames: ["CS", "IS", "TELECOM"],
      ballotCount: 3000,
      eligibleCount: 4000,
      partyNames: ["Team Dynamic", "Innovation and Excellence"],
    }),
  );
  elections.push(
    await createElection({
      title: "PERF-C-UTGSU-HIST",
      year: "2087",
      type: "UTGSU",
      unitId,
      positions: POSITIONS_A,
      candidatesPerPosition: 2,
      stationNames: ["SITC", "SBPA"],
      ballotCount: 2000,
      eligibleCount: 1000,
      partyNames: ["Alliance", "Coalition"],
    }),
  );
  // mark historic closed + snapshot-ish
  await prisma.election.update({
    where: { id: elections[2].id },
    data: {
      status: "closed",
      resultsPublishedAt: new Date(),
      showLiveResultsToPublic: true,
    },
  });
  return { dataset: "C", elections };
}

async function main() {
  const which = parseArgs();
  const { unit } = await ensureAdmin();
  await wipePerfElections();

  const out = { seededAt: new Date().toISOString(), datasets: [] };
  if (which === "A" || which === "ALL") out.datasets.push(await seedA(unit.id));
  if (which === "B" || which === "ALL") out.datasets.push(await seedB(unit.id));
  if (which === "C" || which === "ALL") out.datasets.push(await seedC(unit.id));

  fs.mkdirSync(resultsDir, { recursive: true });
  fs.writeFileSync(
    path.join(resultsDir, `seed-${which.toLowerCase()}.json`),
    JSON.stringify(out, null, 2),
  );
  console.log(JSON.stringify(out, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
