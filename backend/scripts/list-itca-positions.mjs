import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
const e = await p.election.findFirst({
  where: { year: "2027", type: { equals: "ITCA", mode: "insensitive" } },
  select: { id: true },
});
const c = await p.candidate.findMany({
  where: { electionId: e.id },
  select: { position: true, name: true, party: true },
  orderBy: [{ position: "asc" }, { name: "asc" }],
});
const by = {};
for (const x of c) {
  (by[x.position] ??= []).push(`${x.name} (${x.party})`);
}
const ballots = await p.ballot.findMany({
  where: { electionId: e.id },
  select: { selectionsJson: true, castAt: true },
  orderBy: { castAt: "desc" },
  take: 10,
});
console.log(
  JSON.stringify(
    {
      electionId: e.id,
      positionCount: Object.keys(by).length,
      positions: by,
      recentBallots: ballots.map((b) => {
        let sel = {};
        try {
          sel = JSON.parse(b.selectionsJson);
        } catch {}
        return {
          castAt: b.castAt,
          seatCount: Object.keys(sel).length,
          seats: Object.keys(sel).sort(),
        };
      }),
    },
    null,
    2,
  ),
);
await p.$disconnect();
