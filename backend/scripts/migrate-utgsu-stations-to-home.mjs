/**
 * Reassign open UTGSU ballots onto campus school stations:
 *   ITCA → SITC, ECOMANSA → SBPA, SoSHSA/SSA → SAS, … (see HOME_TO_UTGSU_STATION)
 *
 * Also recovers leftover ballots still on the collapsed "UTGSU" station via
 * cast / AppSignup audits, then maps home → campus code.
 *
 * Usage: node scripts/migrate-utgsu-stations-to-home.mjs
 */
import "dotenv/config";
import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

/** Keep in sync with backend/src/lib/homeAssociations.ts */
const HOME_TO_UTGSU_STATION = {
  LSA: "FL",
  ITCA: "SITC",
  SSA: "SAS",
  SOSHSA: "SAS",
  AESSA: "SAES",
  ECOMANSA: "SBPA",
  AESA: "SAE",
  EDUSA: "SoE",
  JSA: "SJDM",
  SAPEH: "SMAHS",
  UNIGAMSA: "SMAHS",
  "UTG-NSA": "SMAHS",
};

const HOME_CODES = [
  "LSA",
  "ITCA",
  "SSA",
  "SoSHSA",
  "AESSA",
  "ECOMANSA",
  "AESA",
  "EDUSA",
  "JSA",
  "SAPEH",
  "UNIGAMSA",
  "UTG-NSA",
];

const CAMPUS = new Set(
  Object.values(HOME_TO_UTGSU_STATION).map((s) => s.toUpperCase()),
);

function utgsuStationForHome(homeUnit) {
  const key = String(homeUnit || "")
    .trim()
    .toUpperCase();
  if (!key) return null;
  return HOME_TO_UTGSU_STATION[key] ?? null;
}

function normalizeHome(raw) {
  const code = String(raw || "")
    .trim()
    .toUpperCase();
  if (!code || code === "UTGSU") return null;
  if (CAMPUS.has(code)) return null; // already a campus code, not a home
  for (const h of HOME_CODES) {
    if (h.toUpperCase() === code) return h;
  }
  if (code === "SOSHSA") return "SoSHSA";
  return null;
}

function hashVoterKey(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function ensureStation(electionId, name) {
  const existing = await prisma.pollingStation.findFirst({
    where: {
      electionId,
      name: { equals: name, mode: "insensitive" },
    },
  });
  if (existing) return existing;
  try {
    return await prisma.pollingStation.create({
      data: { electionId, name, location: name },
    });
  } catch {
    return prisma.pollingStation.findFirst({
      where: {
        electionId,
        name: { equals: name, mode: "insensitive" },
      },
    });
  }
}

async function moveBallot(ballotId, stationId, label) {
  await prisma.ballot.update({
    where: { id: ballotId },
    data: { stationId },
  });
  console.log(`moved ${ballotId} → ${label}`);
}

async function main() {
  const election = await prisma.election.findFirst({
    where: {
      status: "open",
      OR: [{ type: "UTGSU" }, { title: "UTGSU" }],
    },
    orderBy: { year: "desc" },
  });
  if (!election) {
    console.log("No open UTGSU election");
    return;
  }

  const stations = await prisma.pollingStation.findMany({
    where: { electionId: election.id },
    select: { id: true, name: true },
  });

  let moved = 0;
  let skipped = 0;

  // 1) Association-named stations → campus codes
  for (const station of stations) {
    const home = normalizeHome(station.name);
    if (!home) continue;
    const campus = utgsuStationForHome(home);
    if (!campus) continue;
    if (station.name.toUpperCase() === campus.toUpperCase()) continue;

    const ballots = await prisma.ballot.findMany({
      where: { electionId: election.id, stationId: station.id },
      select: { id: true },
    });
    if (!ballots.length) continue;

    const target = await ensureStation(election.id, campus);
    if (!target) {
      console.log(`skip station ${station.name}: could not create ${campus}`);
      skipped += ballots.length;
      continue;
    }

    for (const b of ballots) {
      await moveBallot(b.id, target.id, `${station.name}→${campus}`);
      moved += 1;
    }
  }

  // Refresh stations after association moves
  const stationsAfter = await prisma.pollingStation.findMany({
    where: { electionId: election.id },
    select: { id: true, name: true },
  });

  const utgsuStation = stationsAfter.find(
    (s) => s.name.trim().toUpperCase() === "UTGSU",
  );

  // 2) Leftover blob on "UTGSU" — recover home then map to campus
  if (utgsuStation) {
    const blobBallots = await prisma.ballot.findMany({
      where: { electionId: election.id, stationId: utgsuStation.id },
      select: { id: true, voterKeyHash: true },
    });
    console.log(
      `UTGSU ${election.year}: ${blobBallots.length} ballots still on collapsed station`,
    );

    const signups = await prisma.auditLog.findMany({
      where: {
        action: "voter.app_signup",
        entityType: "AppSignup",
        entityId: { startsWith: `${election.id}:` },
      },
      select: { entityId: true, unitCode: true, afterJson: true },
    });

    const homeByClerk = new Map();
    const homeByVkPrefix = new Map();
    const homeByVoterHash = new Map();

    for (const s of signups) {
      let home = normalizeHome(s.unitCode);
      if (!home && s.afterJson) {
        try {
          const after = JSON.parse(s.afterJson);
          home = normalizeHome(after.homeUnit);
        } catch {
          /* ignore */
        }
      }
      if (!home) continue;
      const suffix = s.entityId.slice(election.id.length + 1);
      if (suffix.startsWith("vk:")) {
        homeByVkPrefix.set(suffix.slice(3), home);
      } else if (suffix) {
        homeByClerk.set(suffix, home);
        homeByVoterHash.set(hashVoterKey(suffix), home);
      }
    }

    const tokens = await prisma.devicePushToken.findMany({
      where: { homeUnit: { not: null }, clerkUserId: { not: null } },
      select: { clerkUserId: true, homeUnit: true },
    });
    for (const t of tokens) {
      const home = normalizeHome(t.homeUnit);
      if (!home || !t.clerkUserId) continue;
      if (!homeByClerk.has(t.clerkUserId)) homeByClerk.set(t.clerkUserId, home);
      const h = hashVoterKey(t.clerkUserId);
      if (!homeByVoterHash.has(h)) homeByVoterHash.set(h, home);
    }

    for (const ballot of blobBallots) {
      const audit = await prisma.auditLog.findFirst({
        where: {
          action: "ballot.cast",
          entityType: "Ballot",
          entityId: ballot.id,
        },
        orderBy: { createdAt: "desc" },
        select: { unitCode: true, afterJson: true },
      });

      let home = null;
      if (audit?.afterJson) {
        try {
          const after = JSON.parse(audit.afterJson);
          home =
            normalizeHome(after.homeUnit) ||
            (utgsuStationForHome(after.homeUnit)
              ? normalizeHome(after.homeUnit)
              : null);
          // after.homeUnit may already be association; also accept campus via stationName
          if (!home && after.homeUnit) home = normalizeHome(after.homeUnit);
        } catch {
          /* ignore */
        }
      }
      if (!home) home = normalizeHome(audit?.unitCode);
      if (!home) home = homeByVoterHash.get(ballot.voterKeyHash) || null;
      if (!home) {
        home = homeByVkPrefix.get(ballot.voterKeyHash.slice(0, 32)) || null;
      }

      const campus = home ? utgsuStationForHome(home) : null;
      if (!campus) {
        skipped += 1;
        console.log(`skip ${ballot.id}: no home association on audit`);
        continue;
      }

      const target = await ensureStation(election.id, campus);
      if (!target) {
        skipped += 1;
        console.log(`skip ${ballot.id}: could not create station ${campus}`);
        continue;
      }

      await moveBallot(ballot.id, target.id, campus);
      moved += 1;
    }
  }

  const finalStations = await prisma.pollingStation.findMany({
    where: { electionId: election.id },
    select: {
      name: true,
      _count: { select: { ballots: true } },
    },
    orderBy: { name: "asc" },
  });
  console.log(`done: moved=${moved} skipped=${skipped}`);
  console.log(
    "stations:",
    finalStations.map((s) => `${s.name}:${s._count.ballots}`).join(", "),
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
