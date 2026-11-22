import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

const total = await p.auditLog.count({
  where: { action: "voter.app_signup", entityType: "AppSignup" },
});
const clerkish = await p.auditLog.count({
  where: {
    action: "voter.app_signup",
    entityType: "AppSignup",
    entityId: { contains: "user_" },
  },
});
const vkish = await p.auditLog.count({
  where: {
    action: "voter.app_signup",
    entityType: "AppSignup",
    entityId: { contains: ":vk:" },
  },
});

const utgsu = await p.election.findFirst({
  where: { year: "2027", OR: [{ type: "UTGSU" }, { title: "UTGSU" }] },
  select: { id: true, registeredVoters: true, status: true, closesAt: true },
});

const forUtgsu = utgsu
  ? await p.auditLog.count({
      where: {
        action: "voter.app_signup",
        entityType: "AppSignup",
        entityId: { startsWith: `${utgsu.id}:` },
      },
    })
  : 0;

console.log({
  totalAppSignupAudits: total,
  clerkUserMarkers: clerkish,
  voteKeyMarkers: vkish,
  utgsu2027: utgsu,
  utgsu2027AuditCount: forUtgsu,
});

await p.$disconnect();
