import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
const r = await p.candidate.updateMany({
  where: { position: "Technical & Logistic Minister" },
  data: { position: "Technical & Logistics Minister" },
});
console.log(JSON.stringify({ healed: r.count }));
await p.$disconnect();
