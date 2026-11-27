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
  /** End time is fixed at create — updates are rejected below. */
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

  // Voting end time is permanent once set at create — no extend / reset.
  if (parsed.data.closesAt !== undefined) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Voting end time cannot be changed after the election is created.",
          code: "closes_at_locked",
        },
        { status: 400 },
      ),
    );
  }

  const election = await prisma.election.update({
    where: { id },
    data: {
      title: parsed.data.title,
      type: parsed.data.type,
      registeredVoters: parsed.data.registeredVoters,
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

  const counts = await prisma.election.findUnique({
    where: { id },
    select: {
      _count: {
        select: {
          candidates: true,
          ballots: true,
          announcements: true,
          stations: true,
        },
      },
    },
  });
  if (!counts) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  try {
    await prisma.election.delete({ where: { id } });
  } catch (err) {
    console.error("DELETE /api/admin/elections/[id] failed:", err);
    return withCors(
      req,
      Response.json(
        { error: "Could not delete election. Try again." },
        { status: 500 },
      ),
    );
  }

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.delete",
    entityType: "Election",
    entityId: id,
    summary: `Deleted election ${before.title} ${before.year} (${counts._count.ballots} ballots, ${counts._count.candidates} candidates)`,
    before,
    unitCode: before.type || before.title,
    ip: clientIp(req.headers),
  });

  return withCors(
    req,
    Response.json({
      ok: true,
      deleted: {
        id,
        title: before.title,
        year: before.year,
        ...counts._count,
      },
    }),
  );
}
