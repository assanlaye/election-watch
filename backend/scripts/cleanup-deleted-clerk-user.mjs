import { createHash } from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const clerkUserId = "user_3M661zFZZ4UgTK5yGsmBuJSHio0";
const email = "as22226129@utg.edu.gm";

const push = await prisma.devicePushToken.deleteMany({ where: { clerkUserId } });

const auditLogs = await prisma.auditLog.findMany({
  where: {
    OR: [
      { entityId: { contains: clerkUserId } },
      { afterJson: { contains: clerkUserId } },
      { afterJson: { contains: email } },
      { afterJson: { contains: "22226129" } },
    ],
  },
  select: { id: true },
});

const audits = auditLogs.length
  ? await prisma.auditLog.deleteMany({
      where: { id: { in: auditLogs.map((l) => l.id) } },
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
    },
    null,
    2,
  ),
);
await prisma.$disconnect();
