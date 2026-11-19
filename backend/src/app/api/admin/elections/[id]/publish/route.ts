import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  findElectionForPublic,
  hashSnapshot,
  loadBallots,
  projectUserAppData,
  tallyBallots,
} from "@/lib/electionLogic";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  publish: z.boolean(),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Convenience toggle — prefer /api/admin/results/publish for station-by-station. */
export async function POST(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx: auth } = access;

  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: "publish boolean required" }, { status: 400 }),
    );
  }

  const election = await findElectionForPublic({
    electionId: id,
    requireCandidates: false,
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  if (parsed.data.publish) {
    if (election.candidates.length < 1) {
      return withCors(
        req,
        Response.json(
          { error: "Add candidates before publishing results" },
          { status: 400 },
        ),
      );
    }
    const stationIds = election.stations.map((s) => s.id);
    const ballots = await loadBallots(election.id);
    const tallies = tallyBallots(ballots, { stationIds });
    const snapshot = projectUserAppData(election, tallies, { published: true });
    const hash = hashSnapshot(snapshot);

    const release = await prisma.$transaction(async (tx) => {
      const created = await tx.resultsRelease.create({
        data: {
          electionId: election.id,
          publishedById: auth.userId,
          stationIdsJson: JSON.stringify(stationIds),
          maxBallots: null,
          perStationCapsJson: "{}",
          includedBallotIdsJson: JSON.stringify(tallies.includedBallotIds),
          ballotCount: tallies.ballotCount,
          snapshotJson: JSON.stringify(snapshot),
          snapshotHash: hash,
          note: "Full publish via elections publish toggle",
        },
      });
      await tx.election.update({
        where: { id },
        data: {
          resultsPublishedAt: new Date(),
          resultsSnapshotJson: JSON.stringify(snapshot),
          resultsSnapshotHash: hash,
        },
      });
      return created;
    });

    await writeAudit({
      actorId: auth.userId,
      actorUsername: auth.session.username,
      action: "election.publish",
      entityType: "ResultsRelease",
      entityId: release.id,
      summary: `Published all ${tallies.ballotCount} online ballot(s)`,
      after: { snapshotHash: hash, ballotCount: tallies.ballotCount },
      ip: clientIp(req.headers),
    });

    return withCors(
      req,
      Response.json({
        release,
        snapshotHash: hash,
        ballotCount: tallies.ballotCount,
      }),
    );
  }

  return withCors(
    req,
    Response.json(
      {
        error:
          "Published results cannot be unpublished. Publish is permanent.",
      },
      { status: 403 },
    ),
  );
}
