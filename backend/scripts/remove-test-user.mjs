/**
 * Remove a test student identity from Postgres (not Clerk — needs CLERK_SECRET_KEY).
 * Email: as22226129@utg.edu.gm
 */
import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";

const EMAIL = "as22226129@utg.edu.gm";
const MAT = "22226129";
const prisma = new PrismaClient();

function hashVoterKey(value) {
  return createHash("sha256").update(value).digest("hex");
}

const hashes = [
  hashVoterKey(EMAIL),
  hashVoterKey(EMAIL.toLowerCase()),
  hashVoterKey(`mat:${MAT}`),
  hashVoterKey(MAT),
];

const result = {
  email: EMAIL,
  mat: MAT,
  eligibleVoters: 0,
  ballots: 0,
  pushTokens: 0,
  auditLogs: 0,
  adminUsers: 0,
  registeredVotersAdjusted: [],
};

const eligible = await prisma.eligibleVoter.deleteMany({
  where: {
    OR: [
      { matNumber: MAT },
      { matNumber: { equals: MAT, mode: "insensitive" } },
      { matNumber: { contains: "22226129" } },
    ],
  },
});
result.eligibleVoters = eligible.count;

const ballots = await prisma.ballot.findMany({
  where: { voterKeyHash: { in: hashes } },
  select: { id: true, electionId: true },
});
if (ballots.length) {
  const byElection = {};
  for (const b of ballots) {
    byElection[b.electionId] = (byElection[b.electionId] ?? 0) + 1;
  }
  await prisma.ballot.deleteMany({
    where: { id: { in: ballots.map((b) => b.id) } },
  });
  result.ballots = ballots.length;
}

// App-signup audit markers (entityId = electionId:clerkUserId) — match email in JSON.
const signupLogs = await prisma.auditLog.findMany({
  where: {
    OR: [
      { action: "voter.app_signup", afterJson: { contains: EMAIL } },
      { action: "voter.app_signup", afterJson: { contains: MAT } },
      { summary: { contains: EMAIL, mode: "insensitive" } },
    ],
  },
  select: { id: true, entityId: true, afterJson: true },
});

for (const log of signupLogs) {
  let electionId = null;
  try {
    const parsed = JSON.parse(log.afterJson || "{}");
    electionId = parsed.electionId || log.entityId?.split(":")[0] || null;
  } catch {
    electionId = log.entityId?.split(":")[0] || null;
  }
  if (electionId) {
    const el = await prisma.election.findUnique({
      where: { id: electionId },
      select: { registeredVoters: true },
    });
    if (el && el.registeredVoters > 0) {
      await prisma.election.update({
        where: { id: electionId },
        data: { registeredVoters: { decrement: 1 } },
      });
      result.registeredVotersAdjusted.push(electionId);
    }
  }
}

if (signupLogs.length) {
  await prisma.auditLog.deleteMany({
    where: { id: { in: signupLogs.map((l) => l.id) } },
  });
  result.auditLogs = signupLogs.length;
}

// Any other audit rows mentioning this email
const otherAudits = await prisma.auditLog.deleteMany({
  where: {
    OR: [
      { summary: { contains: EMAIL, mode: "insensitive" } },
      { afterJson: { contains: EMAIL } },
      { beforeJson: { contains: EMAIL } },
    ],
  },
});
result.auditLogs += otherAudits.count;

const admins = await prisma.adminUser.deleteMany({
  where: {
    OR: [
      { username: { equals: EMAIL, mode: "insensitive" } },
      { username: { equals: MAT, mode: "insensitive" } },
      { username: { contains: "22226129", mode: "insensitive" } },
    ],
  },
});
result.adminUsers = admins.count;

console.log(JSON.stringify(result, null, 2));
await prisma.$disconnect();
