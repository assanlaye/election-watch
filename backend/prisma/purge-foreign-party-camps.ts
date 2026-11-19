/**
 * Delete cross-family PartyCamp rows:
 * - Alliance/Coalition on non-UTGSU elections
 * - Team Red/Team Blue on UTGSU elections
 *
 *   npx tsx prisma/purge-foreign-party-camps.ts
 */
import { prisma } from "../src/lib/prisma";
import { isForeignPartyCamp } from "../src/lib/electionRules";

async function main() {
  const elections = await prisma.election.findMany({
    select: {
      id: true,
      type: true,
      title: true,
      year: true,
      partyCamps: { select: { id: true, name: true } },
    },
  });

  let deleted = 0;
  for (const el of elections) {
    const foreign = el.partyCamps.filter((c) =>
      isForeignPartyCamp(el, c.name),
    );
    if (!foreign.length) continue;
    await prisma.partyCamp.deleteMany({
      where: { id: { in: foreign.map((c) => c.id) } },
    });
    deleted += foreign.length;
    console.log(
      `Purged ${foreign.map((c) => c.name).join(", ")} from ${el.type || el.title} ${el.year}`,
    );
  }
  console.log(`Done. Deleted ${deleted} foreign camp(s).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
