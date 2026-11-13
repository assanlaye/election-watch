import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const MAP: Record<string, string> = {
  "Level 200": "2nd year",
  "Level 300": "3rd year",
  "Level 400": "4th year",
};

async function main() {
  for (const [from, to] of Object.entries(MAP)) {
    const result = await prisma.candidate.updateMany({
      where: { yearLevel: from },
      data: { yearLevel: to },
    });
    console.log(`${from} -> ${to}: ${result.count}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
