import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();

async function main() {
  const elections = await p.election.findMany({
    select: {
      id: true,
      title: true,
      type: true,
      year: true,
      status: true,
    },
    orderBy: [{ year: "desc" }, { type: "asc" }],
  });
  console.log("All elections:");
  for (const e of elections) {
    console.log(`- ${e.type} ${e.year} (${e.status}) ${e.id}`);
  }

  const targets = elections.filter(
    (e) => e.year === "2027" || e.type.toUpperCase().includes("UTGSU"),
  );

  for (const e of targets) {
    const camps = await p.partyCamp.findMany({
      where: { electionId: e.id },
      select: { id: true, name: true, color: true, shortName: true },
    });
    const cands = await p.candidate.findMany({
      where: { electionId: e.id },
      select: {
        id: true,
        name: true,
        position: true,
        photoUrl: true,
        party: true,
        gender: true,
      },
      orderBy: [{ party: "asc" }, { name: "asc" }],
    });
    console.log(`\n=== ${e.type} ${e.year} (${cands.length} candidates) ===`);
    console.log(
      "Camps:",
      camps.map((c) => `${c.name}(${c.shortName}):${c.color}`).join(", ") ||
        "(none)",
    );
    const withPhoto = cands.filter((c) => c.photoUrl).length;
    console.log(`Photos: ${withPhoto}/${cands.length}`);
    for (const c of cands) {
      console.log(
        `- [${c.party}] ${c.name} | ${c.gender || "?"} | ${c.position} | photo: ${c.photoUrl ? c.photoUrl.slice(0, 70) : "NO"}`,
      );
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => p.$disconnect());
