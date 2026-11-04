import { NextRequest } from "next/server";

import { requireAuth } from "@/lib/auth";
import { resolveCandidatePhotoUrl } from "@/lib/candidatePhotos";
import { preflight, withCors } from "@/lib/cors";
import {
  findElectionForPublic,
  latestRelease,
  loadBallots,
  projectUserAppData,
  tallyBallots,
  talliesFromRelease,
} from "@/lib/electionLogic";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Full live tallies for IEC only (all online ballots, even before publish). */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);

  const url = new URL(req.url);
  const electionId = url.searchParams.get("electionId");
  const year = url.searchParams.get("year");
  const election = await findElectionForPublic({ electionId, year });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const ballots = await loadBallots(election.id);
  const live = tallyBallots(ballots);
  const isPublished = Boolean(election.resultsPublishedAt);
  const release = isPublished ? await latestRelease(election.id) : null;
  const publishedTallies = talliesFromRelease(ballots, release);
  let publishedStationIds: string[] = [];
  try {
    publishedStationIds = release
      ? (JSON.parse(release.stationIdsJson || "[]") as string[])
      : [];
  } catch {
    publishedStationIds = [];
  }
  const publishedSet = new Set(publishedStationIds);
  const liveProjection = projectUserAppData(election, live, {
    published: true,
  });

  const byStation = election.stations.map((s) => ({
    id: s.id,
    name: s.name,
    location: s.location,
    liveBallots: live.totalsByStationId[s.id] ?? 0,
    publishedBallots: publishedTallies.totalsByStationId[s.id] ?? 0,
    isPublished: publishedSet.has(s.id),
  }));

  const candidates = liveProjection.candidates.map((c) => ({
    ...c,
    photo: resolveCandidatePhotoUrl(c.name, c.photo) ?? c.photo,
  }));

  return withCors(
    req,
    Response.json({
      election: {
        id: election.id,
        title: election.title,
        year: election.year,
        status: election.status,
        resultsPublishedAt: election.resultsPublishedAt,
        resultsSnapshotHash: election.resultsSnapshotHash,
      },
      live: {
        ballotCount: live.ballotCount,
        votesByCandidate: live.votesByCandidate,
        byStation,
        topCandidates: [...candidates]
          .sort((a, b) => b.votes - a.votes)
          .slice(0, 12),
        candidates,
        positions: liveProjection.positions,
        recordedTotalVotes: live.ballotCount,
      },
      published: release
        ? {
            releaseId: release.id,
            createdAt: release.createdAt,
            ballotCount: publishedTallies.ballotCount,
            stationIds: publishedStationIds,
            snapshotHash: release.snapshotHash,
          }
        : null,
    }),
  );
}
