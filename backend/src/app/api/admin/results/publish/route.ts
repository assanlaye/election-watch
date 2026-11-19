import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  findElectionForPublic,
  hashSnapshot,
  latestRelease,
  loadBallots,
  projectUserAppData,
  tallyBallots,
} from "@/lib/electionLogic";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

const schema = z
  .object({
    electionId: z.string().min(1).optional(),
    /** Publish every ballot from this one station (merged with already-published stations). */
    stationId: z.string().min(1).optional(),
    /** Publish every station at once (all ballots, no caps). */
    all: z.boolean().optional(),
    note: z.string().optional(),
  })
  .refine((v) => Boolean(v.stationId) || v.all === true, {
    message: "Provide stationId or all: true",
  });

function parseStationIds(json: string | null | undefined): string[] {
  try {
    const parsed = JSON.parse(json || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Publish uncapped results for one station (merged) or all stations. */
export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const access = await requireElectionAccess(
    req,
    parsed.data.electionId,
    ["chairman", "unit_admin"],
  );
  if (access instanceof Response) return withCors(req, access);
  const { ctx: auth } = access;

  const election = await findElectionForPublic({
    electionId: parsed.data.electionId,
    requireCandidates: false,
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "Election not found" }, { status: 404 }),
    );
  }
  if (election.candidates.length < 1) {
    return withCors(
      req,
      Response.json(
        { error: "Add candidates before publishing results" },
        { status: 400 },
      ),
    );
  }

  const allStationIds = election.stations.map((s) => s.id);
  let stationIds: string[];

  if (parsed.data.all) {
    stationIds = allStationIds;
  } else {
    const stationId = parsed.data.stationId!;
    if (!allStationIds.includes(stationId)) {
      return withCors(
        req,
        Response.json({ error: "Unknown station id" }, { status: 400 }),
      );
    }

    const prior =
      election.resultsPublishedAt != null
        ? await latestRelease(election.id)
        : null;
    const priorIds = prior ? parseStationIds(prior.stationIdsJson) : [];
    stationIds = [...new Set([...priorIds, stationId])].filter((id) =>
      allStationIds.includes(id),
    );
  }

  const ballots = await loadBallots(election.id);
  // Full station tallies — no ballot caps.
  const tallies = tallyBallots(ballots, {
    stationIds,
    maxBallots: null,
    perStationCaps: null,
  });

  const snapshot = projectUserAppData(election, tallies, { published: true });
  const hash = hashSnapshot(snapshot);
  const note =
    parsed.data.note ??
    (parsed.data.all
      ? "Published all stations"
      : `Published station ${parsed.data.stationId}`);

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
        note,
      },
    });

    await tx.election.update({
      where: { id: election.id },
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
    action: "results.publish",
    entityType: "ResultsRelease",
    entityId: release.id,
    summary: `Published ${tallies.ballotCount} ballot(s) from ${stationIds.length} station(s)`,
    after: {
      ballotCount: tallies.ballotCount,
      stationIds,
      snapshotHash: hash,
    },
    ip: clientIp(req.headers),
  });

  return withCors(
    req,
    Response.json({
      release,
      ballotCount: tallies.ballotCount,
      stationIds,
      snapshotHash: hash,
      data: snapshot,
    }),
  );
}
