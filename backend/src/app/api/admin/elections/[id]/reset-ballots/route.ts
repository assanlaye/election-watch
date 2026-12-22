import { NextRequest } from "next/server";
import { notifyLiveResults } from "@/lib/livePublicResults";
import { cacheDel } from "@/lib/ttlCache";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  ballotResetAllowed,
  publishedResultsLocked,
} from "@/lib/electionIntegrity";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * Isolated-environment testing helper: wipe unpublished ballots for one election.
 * Disabled in production. Never clears published result markers.
 */
export async function POST(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  if (!ballotResetAllowed()) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Ballot reset is disabled. Use an isolated non-production environment with ALLOW_ELECTION_BALLOT_RESET=1.",
        },
        { status: 403 },
      ),
    );
  }

  const election = await prisma.election.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      type: true,
      year: true,
      resultsPublishedAt: true,
      _count: { select: { ballots: true, candidates: true, releases: true } },
    },
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  if (
    publishedResultsLocked(election) ||
    election._count.releases > 0
  ) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Published results are permanent. Ballot reset cannot modify a published election.",
        },
        { status: 403 },
      ),
    );
  }

  const ballots = await prisma.$transaction(async (tx) => {
    return tx.ballot.deleteMany({ where: { electionId: id } });
  });
  cacheDel("app-data:");
  cacheDel(`tallies:${id}:`);
  notifyLiveResults(id);

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.reset_ballots",
    entityType: "Election",
    entityId: id,
    summary: `Reset unpublished ballots for ${election.type || election.title} ${election.year} (isolated testing)`,
    after: {
      deletedBallots: ballots.count,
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
      deletedReleases: 0,
      candidatesUntouched: election._count.candidates,
    }),
  );
}
