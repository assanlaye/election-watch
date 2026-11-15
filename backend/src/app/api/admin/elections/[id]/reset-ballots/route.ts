import { NextRequest } from "next/server";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * Testing helper: wipe ballots (+ results releases) for one election.
 * Does not touch candidates, stations, camps, or election settings.
 */
export async function POST(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const election = await prisma.election.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      type: true,
      year: true,
      _count: { select: { ballots: true, candidates: true } },
    },
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const [releases, ballots] = await prisma.$transaction([
    prisma.resultsRelease.deleteMany({ where: { electionId: id } }),
    prisma.ballot.deleteMany({ where: { electionId: id } }),
    prisma.election.update({
      where: { id },
      data: {
        resultsPublishedAt: null,
        resultsSnapshotHash: null,
      },
    }),
  ]);

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.reset_ballots",
    entityType: "Election",
    entityId: id,
    summary: `Reset ballots for ${election.type || election.title} ${election.year} (testing)`,
    after: {
      deletedBallots: ballots.count,
      deletedReleases: releases.count,
      candidatesUntouched: election._count.candidates,
    },
    unitCode: election.type || election.title,
    ip: clientIp(req.headers),
  });

  return withCors(
    req,
    Response.json({
      ok: true,
      electionId: id,
      deletedBallots: ballots.count,
      deletedReleases: releases.count,
      candidatesUntouched: election._count.candidates,
    }),
  );
}
