import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const open = await prisma.election.findFirst({
  where: { status: "open" },
  orderBy: { updatedAt: "desc" },
});
if (open && !open.closesAt) {
  const closesAt = new Date(Date.now() + 6 * 3600 * 1000);
  await prisma.election.update({
    where: { id: open.id },
    data: { closesAt },
  });
  console.log("set closesAt", open.title, open.year, closesAt.toISOString());
} else {
  console.log("skip", open?.closesAt ?? "no open election");
}
await prisma.$disconnect();
