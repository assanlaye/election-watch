import { NextRequest } from "next/server";

import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { resolveCandidatePhotoUrl } from "@/lib/candidatePhotos";
import {
  findElectionForPublic,
  latestRelease,
  loadBallots,
  projectUserAppData,
  tallyBallots,
  talliesFromRelease,
} from "@/lib/electionLogic";
import { prisma } from "@/lib/prisma";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);

  const electionId = new URL(req.url).searchParams.get("electionId");
  const election = await findElectionForPublic({ electionId });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const ballots = await loadBallots(election.id);
  const live = tallyBallots(ballots);
  const release = await latestRelease(election.id);
  const published = talliesFromRelease(ballots, release);
  const projection = projectUserAppData(election, live, { published: true });

  const pendingAnnouncements = await prisma.announcement.count({
    where: { electionId: election.id, approvalStatus: "pending" },
  });
  const recentAudit = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return withCors(
    req,
    Response.json({
      election: {
        id: election.id,
        title: election.title,
        year: election.year,
        type: election.type,
        status: election.status,
        resultsPublishedAt: election.resultsPublishedAt,
        resultsSnapshotHash: election.resultsSnapshotHash,
        closesAt: election.closesAt,
      },
      metrics: {
        recordedTotalVotes: live.ballotCount,
        publishedVotes: published.ballotCount,
        recordedInvalidVotes: 0,
        registeredVoters: election.registeredVoters,
        pendingSubmissions: 0,
        pendingAnnouncements,
        candidateCount: projection.candidates.length,
        stationCount: election.stations.length,
      },
      topCandidates: [...projection.candidates]
        .sort((a, b) => b.votes - a.votes)
        .map((c) => ({
          id: c.id,
          name: c.name,
          position: c.position,
          party: c.party,
          photo: resolveCandidatePhotoUrl(c.name, c.photo) ?? c.photo,
          votes: c.votes,
          share:
            live.ballotCount > 0
              ? Math.round((c.votes / live.ballotCount) * 1000) / 10
              : 0,
        })),
      recentAudit,
    }),
  );
}
