/**
 * Remove ITCA 2027 ballots that skipped a contested seat (e.g. Technical).
 */
import { PrismaClient } from "@prisma/client";
import { createHash } from "crypto";

const prisma = new PrismaClient();

function canon(position) {
  const raw = String(position || "")
    .trim()
    .replace(/\s+/g, " ");
  const key = raw.toLowerCase();
  const aliases = {
    "technical & logistic minister": "Technical & Logistics Minister",
    "technical & logistics minister": "Technical & Logistics Minister",
  };
  return (aliases[key] ?? raw).toLowerCase();
}

const election = await prisma.election.findFirst({
  where: { year: "2027", type: { equals: "ITCA", mode: "insensitive" } },
});
if (!election) {
  console.error("ITCA 2027 not found");
  process.exit(1);
}

const candidates = await prisma.candidate.findMany({
  where: { electionId: election.id },
  select: { position: true },
});
const required = [
  ...new Set(candidates.map((c) => canon(c.position))),
];

const ballots = await prisma.ballot.findMany({
  where: { electionId: election.id },
  select: { id: true, selectionsJson: true },
});

const incomplete = [];
for (const b of ballots) {
  let sel = {};
  try {
    sel = JSON.parse(b.selectionsJson);
  } catch {
    sel = {};
  }
  const have = new Set(Object.keys(sel).map(canon));
  const missing = required.filter((r) => !have.has(r));
  if (missing.length) incomplete.push({ id: b.id, missing });
}

if (incomplete.length) {
  await prisma.ballot.deleteMany({
    where: { id: { in: incomplete.map((b) => b.id) } },
  });
}

console.log(
  JSON.stringify(
    {
      requiredSeats: required.length,
      deletedIncomplete: incomplete.length,
      details: incomplete,
    },
    null,
    2,
  ),
);
await prisma.$disconnect();
