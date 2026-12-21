import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { requireElectionAccess } from "@/lib/orgAccess";
import {
  PublishRejected,
  publishOfficialResults,
} from "@/lib/publishResults";

const schema = z
  .object({
    electionId: z.string().min(1).optional(),
    /** Publish every ballot from this one station (merged with already-published stations). */
    stationId: z.string().min(1).optional(),
    /** Publish every station at once (all ballots, no caps). */
    all: z.boolean().optional(),
    note: z.string().optional(),
    confirmation: z.string().trim().min(1),
  })
  .refine((v) => Boolean(v.stationId) || v.all === true, {
    message: "Provide stationId or all: true",
  });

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

  if (!parsed.data.electionId) {
    return withCors(
      req,
      Response.json({ error: "electionId required" }, { status: 400 }),
    );
  }

  try {
    const published = await publishOfficialResults({
      electionId: parsed.data.electionId,
      publishedById: auth.userId,
      mode: parsed.data.all ? "all" : "station",
      stationId: parsed.data.stationId,
      note: parsed.data.note,
      confirmation: parsed.data.confirmation,
    });

    await writeAudit({
      actorId: auth.userId,
      actorUsername: auth.session.username,
      action: "results.publish",
      entityType: "ResultsRelease",
      entityId: published.release.id,
      summary: `Published ${published.ballotCount} ballot(s) from ${published.stationIds.length} station(s)`,
      after: {
        ballotCount: published.ballotCount,
        stationIds: published.stationIds,
        snapshotHash: published.snapshotHash,
      },
      ip: clientIp(req.headers),
    });

    return withCors(
      req,
      Response.json({
        release: published.release,
        ballotCount: published.ballotCount,
        stationIds: published.stationIds,
        snapshotHash: published.snapshotHash,
        data: published.snapshot,
      }),
    );
  } catch (err) {
    if (err instanceof PublishRejected) {
      return withCors(
        req,
        Response.json({ error: err.message }, { status: err.status }),
      );
    }
    throw err;
  }
}
