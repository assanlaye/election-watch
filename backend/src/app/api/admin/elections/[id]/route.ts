import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id);
  if (access instanceof Response) return withCors(req, access);

  const election = await prisma.election.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          candidates: true,
          announcements: true,
          stations: true,
          ballots: true,
        },
      },
    },
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }
  return withCors(req, Response.json({ election }));
}

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  type: z.string().optional(),
  registeredVoters: z.number().int().nonnegative().optional(),
  closesAt: z.string().datetime().nullable().optional(),
});

export async function PATCH(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const before = access.election;

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  // Admins cannot reassign an election to another organization.
  if (
    parsed.data.type &&
    !ctx.allowedUnitCodes.includes(parsed.data.type)
  ) {
    return withCors(
      req,
      Response.json(
        { error: "You can only keep elections under your assigned organization" },
        { status: 403 },
      ),
    );
  }

  const election = await prisma.election.update({
    where: { id },
    data: {
      title: parsed.data.title,
      type: parsed.data.type,
      registeredVoters: parsed.data.registeredVoters,
      closesAt:
        parsed.data.closesAt === undefined
          ? undefined
          : parsed.data.closesAt
            ? new Date(parsed.data.closesAt)
            : null,
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.update",
    entityType: "Election",
    entityId: id,
    summary: `Updated election ${election.title} ${election.year}`,
    before,
    after: election,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ election }));
}

export async function DELETE(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;
  const before = access.election;

  await prisma.election.delete({ where: { id } });
  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.delete",
    entityType: "Election",
    entityId: id,
    summary: `Deleted election ${before.title} ${before.year}`,
    before,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ ok: true }));
}
