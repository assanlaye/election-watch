import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp, writeAudit } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { requireElectionAccess } from "@/lib/orgAccess";
import {
  PublishRejected,
  publishOfficialResults,
} from "@/lib/publishResults";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  publish: z.boolean(),
  confirmation: z.string().trim().min(1),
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
      Response.json(
        { error: "publish and typed confirmation are required" },
        { status: 400 },
      ),
    );
  }

  if (!parsed.data.publish) {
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

  try {
    const published = await publishOfficialResults({
      electionId: id,
      publishedById: auth.userId,
      mode: "all",
      note: "Full publish via elections publish toggle",
      confirmation: parsed.data.confirmation,
    });

    await writeAudit({
      actorId: auth.userId,
      actorUsername: auth.session.username,
      action: "election.publish",
      entityType: "ResultsRelease",
      entityId: published.release.id,
      summary: `Published all ${published.ballotCount} online ballot(s)`,
      after: {
        snapshotHash: published.snapshotHash,
        ballotCount: published.ballotCount,
      },
      ip: clientIp(req.headers),
    });

    return withCors(
      req,
      Response.json({
        release: published.release,
        snapshotHash: published.snapshotHash,
        ballotCount: published.ballotCount,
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
