import { NextRequest } from "next/server";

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
import {
  electionInScope,
  findScopedElection,
  requireAdminContext,
} from "@/lib/orgAccess";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Full live tallies for IEC / unit admins (all online ballots, even before publish). */
export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req, ["chairman", "unit_admin"]);
  if (ctx instanceof Response) return withCors(req, ctx);

  const url = new URL(req.url);
  const electionId = url.searchParams.get("electionId");
  const year = url.searchParams.get("year");
  const unit = url.searchParams.get("unit") || url.searchParams.get("type");
  const stationId = url.searchParams.get("stationId")?.trim() || null;

  const scoped = await findScopedElection(ctx, {
    electionId,
    year,
    type: unit,
  });
  if (!scoped || !electionInScope(scoped, ctx)) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const election = await findElectionForPublic({ electionId: scoped.id });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  if (stationId && !election.stations.some((s) => s.id === stationId)) {
    return withCors(
      req,
      Response.json({ error: "Polling station not found" }, { status: 404 }),
    );
  }

  const ballots = await loadBallots(election.id);
  const allLive = tallyBallots(ballots);
  const live = stationId
    ? tallyBallots(ballots, { stationIds: [stationId] })
    : allLive;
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
    liveBallots: allLive.totalsByStationId[s.id] ?? 0,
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
        type: election.type,
        status: election.status,
        resultsPublishedAt: election.resultsPublishedAt,
        resultsSnapshotHash: election.resultsSnapshotHash,
      },
      scope: {
        isUniversityAdmin: ctx.isUniversityAdmin,
        assignments: ctx.assignments,
        activeUnitCode: election.type || election.title,
      },
      stationId,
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
