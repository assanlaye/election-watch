import { NextRequest } from "next/server";
import { effectiveElectionStatus } from "@/lib/electionIntegrity";

import { scopedAuditLogWhere } from "@/lib/audit";
import { resolveCandidatePhotoUrl } from "@/lib/candidatePhotos";
import { preflight, withCors } from "@/lib/cors";
import {
  aggregateLiveTallies,
  findElectionForPublic,
  latestRelease,
  projectUserAppData,
} from "@/lib/electionLogic";
import { electionOpenToAssociation } from "@/lib/eligibleVoterPolicy";
import {
  electionInScope,
  findScopedElection,
  requireAdminContext,
} from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { cacheGetOrSet } from "@/lib/ttlCache";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req, ["chairman", "unit_admin"]);
  if (ctx instanceof Response) return withCors(req, ctx);

  const url = new URL(req.url);
  const electionId = url.searchParams.get("electionId");
  const unit = url.searchParams.get("unit") || url.searchParams.get("type");
  const hoursRaw = url.searchParams.get("hours");
  const hoursParsed = hoursRaw ? Number(hoursRaw) : NaN;
  const hours =
    Number.isFinite(hoursParsed) &&
    hoursParsed > 0 &&
    [2, 4, 8, 24].includes(hoursParsed)
      ? hoursParsed
      : null;
  const since = hours
    ? new Date(Date.now() - hours * 60 * 60 * 1000)
    : null;

  const election = await findScopedElection(ctx, { electionId, type: unit });
  if (!election || !electionInScope(election, ctx)) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const payload = await cacheGetOrSet(
    `dashboard:${election.id}:${ctx.userId}:h${hours ?? "all"}`,
    5_000,
    async () => {
      const full = await findElectionForPublic({
        electionId: election.id,
        slim: true,
        requireCandidates: false,
      });
      if (!full) return null;

      const [live, windowed, release, pendingAnnouncements, recentAudit] =
        await Promise.all([
          aggregateLiveTallies(full.id),
          since
            ? aggregateLiveTallies(full.id, { since })
            : Promise.resolve(null),
          latestRelease(full.id),
          prisma.announcement.count({
            where: { electionId: full.id, approvalStatus: "pending" },
          }),
          (async () => {
            const auditWhere = await scopedAuditLogWhere(ctx, {
              includeLegacyEntityScope: false,
            });
            return prisma.auditLog.findMany({
              where: auditWhere,
              orderBy: { createdAt: "desc" },
              take: 10,
              select: {
                id: true,
                action: true,
                summary: true,
                createdAt: true,
                actorUsername: true,
                entityType: true,
                entityId: true,
              },
            });
          })(),
        ]);

      const candidateTallies = windowed ?? live;
      const projection = projectUserAppData(full, candidateTallies, {
        revealVotes: true,
      });

      return {
        election: {
          id: full.id,
          title: full.title,
          year: full.year,
          type: full.type,
          status: effectiveElectionStatus(full.status, full.closesAt),
          resultsPublishedAt: full.resultsPublishedAt,
          resultsSnapshotHash: full.resultsSnapshotHash,
          closesAt: full.closesAt,
          openToAssociation: electionOpenToAssociation(full),
        },
        scope: {
          isUniversityAdmin: ctx.isUniversityAdmin,
          assignments: ctx.assignments,
          activeUnitCode: full.type || full.title,
        },
        metrics: {
          // Always all-time — time chips only affect the candidate table.
          recordedTotalVotes: live.ballotCount,
          publishedVotes: release?.ballotCount ?? 0,
          recordedInvalidVotes: 0,
          registeredVoters: projection.registeredVoters,
          pendingSubmissions: 0,
          pendingAnnouncements,
          candidateCount: projection.candidates.length,
          stationCount: full.stations.length,
        },
        rangeHours: hours,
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
              candidateTallies.ballotCount > 0
                ? Math.round((c.votes / candidateTallies.ballotCount) * 1000) /
                  10
                : 0,
          })),
        recentAudit,
      };
    },
  );

  if (!payload) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  return withCors(req, Response.json(payload));
}
