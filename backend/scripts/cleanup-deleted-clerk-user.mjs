import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const clerkUserId = "user_3M661zFZZ4UgTK5yGsmBuJSHio0";
const email = "as22226129@utg.edu.gm";

const push = await prisma.devicePushToken.deleteMany({ where: { clerkUserId } });

const signupLogs = await prisma.auditLog.findMany({
  where: {
    OR: [
      { entityId: { contains: clerkUserId } },
      { afterJson: { contains: clerkUserId } },
      { afterJson: { contains: email } },
      { afterJson: { contains: "22226129" } },
    ],
  },
  select: { id: true, action: true, entityId: true, afterJson: true },
});

let decremented = 0;
for (const log of signupLogs) {
  if (log.action !== "voter.app_signup") continue;
  let electionId = null;
  try {
    electionId = JSON.parse(log.afterJson || "{}").electionId;
  } catch {
    electionId = log.entityId?.split(":")[0] || null;
  }
  if (!electionId) continue;
  const el = await prisma.election.findUnique({
    where: { id: electionId },
    select: { registeredVoters: true },
  });
  if (el?.registeredVoters > 0) {
    await prisma.election.update({
      where: { id: electionId },
      data: { registeredVoters: { decrement: 1 } },
    });
    decremented += 1;
  }
}

const audits = signupLogs.length
  ? await prisma.auditLog.deleteMany({
      where: { id: { in: signupLogs.map((l) => l.id) } },
    })
  : { count: 0 };

const h = (v) => createHash("sha256").update(v).digest("hex");
const ballots = await prisma.ballot.deleteMany({
  where: {
    voterKeyHash: {
      in: [h(clerkUserId), h(email), h("mat:22226129"), h("22226129")],
    },
  },
});

console.log(
  JSON.stringify(
    {
      push: push.count,
      audits: audits.count,
      ballots: ballots.count,
      registeredVotersDecremented: decremented,
    },
    null,
    2,
  ),
);
await prisma.$disconnect();
