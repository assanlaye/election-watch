import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  requireAdminContext,
  requireElectionAccess,
  scopedElectionWhere,
} from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req);
  if (ctx instanceof Response) return withCors(req, ctx);

  const electionId = new URL(req.url).searchParams.get("electionId");
  if (electionId) {
    const access = await requireElectionAccess(req, electionId);
    if (access instanceof Response) return withCors(req, access);
  }

  const stations = await prisma.pollingStation.findMany({
    where: electionId
      ? { electionId }
      : { election: scopedElectionWhere(ctx) },
    orderBy: { name: "asc" },
  });
  return withCors(req, Response.json({ stations }));
}

const createSchema = z.object({
  electionId: z.string().min(1),
  name: z.string().min(1),
  location: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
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
  const { ctx } = access;

  const election = await prisma.election.findUnique({
    where: { id: parsed.data.electionId },
    select: { resultsPublishedAt: true, status: true },
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }
  if (election.resultsPublishedAt) {
    return withCors(
      req,
      Response.json(
        { error: "Published elections cannot add polling stations" },
        { status: 403 },
      ),
    );
  }

  try {
    const station = await prisma.pollingStation.create({
      data: {
        electionId: parsed.data.electionId,
        name: parsed.data.name,
        location: parsed.data.location ?? "",
      },
    });

    await writeAudit({
      actorId: ctx.userId,
      actorUsername: ctx.session.username,
      action: "station.create",
      entityType: "PollingStation",
      entityId: station.id,
      summary: `Created station ${station.name}`,
      after: station,
      ip: clientIp(req.headers),
    });

    return withCors(req, Response.json({ station }, { status: 201 }));
  } catch {
    return withCors(
      req,
      Response.json({ error: "Station name already exists" }, { status: 409 }),
    );
  }
}
