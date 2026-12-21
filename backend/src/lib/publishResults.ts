import { Prisma } from "@prisma/client";

import {
  findElectionForPublic,
  hashSnapshot,
  projectUserAppData,
  tallyBallots,
} from "@/lib/electionLogic";
import {
  electionConfirmationLabel,
  electionConfirmationMatches,
} from "@/lib/electionIntegrity";
import { prisma } from "@/lib/prisma";

export class PublishRejected extends Error {
  status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.name = "PublishRejected";
    this.status = status;
  }
}

export function parseStationIds(json: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(json || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

function isSubset(inner: string[], outer: string[]): boolean {
  const set = new Set(outer);
  return inner.every((id) => set.has(id));
}

export async function publishOfficialResults(params: {
  electionId: string;
  publishedById: string;
  mode: "all" | "station";
  stationId?: string;
  note?: string;
  confirmation: string;
}) {
  const election = await findElectionForPublic({
    electionId: params.electionId,
    requireCandidates: false,
  });
  if (!election) {
    throw new PublishRejected("Election not found", 404);
  }
  if (election.candidates.length < 1) {
    throw new PublishRejected("Add candidates before publishing results", 400);
  }
  if (election.status !== "closed") {
    throw new PublishRejected(
      "Close voting before publishing official results",
      403,
    );
  }
  if (!electionConfirmationMatches(election, params.confirmation)) {
    throw new PublishRejected(
      `Type "${electionConfirmationLabel(election)}" to confirm publication`,
      400,
    );
  }

  const allStationIds = election.stations.map((s) => s.id);
  if (params.mode === "station") {
    const stationId = params.stationId ?? "";
    if (!allStationIds.includes(stationId)) {
      throw new PublishRejected("Unknown station id", 400);
    }
  }

  const run = async () =>
    prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM "Election" WHERE id = ${params.electionId} FOR UPDATE`;

        const locked = await tx.election.findUnique({
          where: { id: params.electionId },
          select: {
            id: true,
            status: true,
            resultsPublishedAt: true,
            resultsSnapshotHash: true,
            resultsSnapshotJson: true,
          },
        });
        if (!locked) {
          throw new PublishRejected("Election not found", 404);
        }
        if (locked.status !== "closed") {
          throw new PublishRejected(
            "Close voting before publishing official results",
            403,
          );
        }

        const ballots = await tx.ballot.findMany({
          where: { electionId: locked.id },
          include: { station: true },
          orderBy: { castAt: "asc" },
        });

        const latest = await tx.resultsRelease.findFirst({
          where: { electionId: locked.id },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: {
            id: true,
            stationIdsJson: true,
            snapshotHash: true,
            snapshotJson: true,
            ballotCount: true,
          },
        });
        const priorIds = latest ? parseStationIds(latest.stationIdsJson) : [];

        let stationIds: string[];
        if (params.mode === "all") {
          stationIds = allStationIds;
        } else {
          stationIds = uniqueIds([...priorIds, params.stationId!]).filter((id) =>
            allStationIds.includes(id),
          );
        }

        const alreadyPublished = Boolean(locked.resultsPublishedAt);
        const expanding =
          alreadyPublished &&
          priorIds.length > 0 &&
          isSubset(priorIds, stationIds) &&
          stationIds.length > priorIds.length;

        if (alreadyPublished && !expanding) {
          throw new PublishRejected(
            "Official results are already published and cannot be overwritten",
            409,
          );
        }

        const tallies = tallyBallots(ballots, {
          stationIds,
          maxBallots: null,
          perStationCaps: null,
        });
        if (tallies.ballotCount < 1) {
          throw new PublishRejected(
            "Cannot publish an empty result. No ballots have been cast.",
            409,
          );
        }
        if (
          params.mode === "station" &&
          !ballots.some((ballot) => ballot.stationId === params.stationId)
        ) {
          throw new PublishRejected(
            "Cannot publish this station because it has no ballots.",
            409,
          );
        }
        const snapshot = projectUserAppData(election, tallies, {
          published: true,
        });
        const hash = hashSnapshot(snapshot);
        const note =
          params.note ??
          (params.mode === "all"
            ? "Published all stations"
            : `Published station ${params.stationId}`);

        const release = await tx.resultsRelease.create({
          data: {
            electionId: locked.id,
            publishedById: params.publishedById,
            stationIdsJson: JSON.stringify(stationIds),
            maxBallots: null,
            perStationCapsJson: "{}",
            includedBallotIdsJson: JSON.stringify(tallies.includedBallotIds),
            ballotCount: tallies.ballotCount,
            snapshotJson: JSON.stringify(snapshot),
            snapshotHash: hash,
            note,
          },
        });

        await tx.election.update({
          where: { id: locked.id },
          data: {
            resultsPublishedAt: locked.resultsPublishedAt ?? new Date(),
            resultsSnapshotJson: JSON.stringify(snapshot),
            resultsSnapshotHash: hash,
          },
        });

        return {
          release,
          snapshot,
          snapshotHash: hash,
          ballotCount: tallies.ballotCount,
          stationIds,
          expanded: expanding,
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 5_000,
        timeout: 15_000,
      },
    );

  try {
    return await run();
  } catch (err) {
    if (err instanceof PublishRejected) throw err;
    const code =
      err && typeof err === "object" && "code" in err
        ? String((err as { code?: string }).code)
        : "";
    if (code === "P2034") {
      throw new PublishRejected(
        "Concurrent publication conflicted. Retry after the first publication finishes.",
        409,
      );
    }
    throw err;
  }
}
