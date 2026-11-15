import { performance } from "perf_hooks";
import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();
const election = await prisma.election.findFirst({
  where: { type: { equals: "ITCA", mode: "insensitive" }, year: "2027" },
  select: { id: true },
});
if (!election) {
  console.error("no election");
  process.exit(1);
}
const id = election.id;

const t0 = performance.now();
const oldBallots = await prisma.ballot.findMany({
  where: { electionId: id },
  include: { station: true },
});
const t1 = performance.now();

const t2 = performance.now();
const rows = await prisma.$queryRaw`
  WITH scoped AS (
    SELECT b.id, b."stationId", b."selectionsJson"
    FROM "Ballot" b
    WHERE b."electionId" = ${id}
  ),
  totals AS (SELECT COUNT(*)::int AS "ballotCount" FROM scoped),
  votes AS (
    SELECT sel.value AS "candidateId", COUNT(*)::int AS votes
    FROM scoped s,
    LATERAL jsonb_each_text(s."selectionsJson"::jsonb) AS sel
    WHERE sel.value IS NOT NULL AND sel.value <> ''
    GROUP BY sel.value
  ),
  by_station AS (
    SELECT s."stationId", COALESCE(ps.name, s."stationId") AS "stationName", COUNT(*)::int AS "stationBallots"
    FROM scoped s
    LEFT JOIN "PollingStation" ps ON ps.id = s."stationId"
    GROUP BY s."stationId", ps.name
  )
  SELECT v."candidateId", v.votes, NULL::text AS "stationId", NULL::text AS "stationName", NULL::int AS "stationBallots", t."ballotCount"
  FROM votes v CROSS JOIN totals t
  UNION ALL
  SELECT NULL, 0, bs."stationId", bs."stationName", bs."stationBallots", t."ballotCount"
  FROM by_station bs CROSS JOIN totals t
  UNION ALL
  SELECT NULL, 0, NULL, NULL, NULL, t."ballotCount"
  FROM totals t
  WHERE NOT EXISTS (SELECT 1 FROM votes) AND NOT EXISTS (SELECT 1 FROM by_station)
`;
const t3 = performance.now();

console.log(
  JSON.stringify(
    {
      electionId: id,
      oldLoadBallotsMs: Math.round(t1 - t0),
      oldBallotRows: oldBallots.length,
      sqlAggregateMs: Math.round(t3 - t2),
      sqlRowCount: rows.length,
    },
    null,
    2,
  ),
);
await prisma.$disconnect();
