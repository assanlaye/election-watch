import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const election = await prisma.election.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          candidates: true,
          announcements: true,
          stations: true,
          submissions: true,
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
  recordedInvalidVotes: z.number().int().nonnegative().optional(),
  closesAt: z.string().datetime().nullable().optional(),
});

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const before = await prisma.election.findUnique({ where: { id } });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const election = await prisma.election.update({
    where: { id },
    data: {
      title: parsed.data.title,
      type: parsed.data.type,
      registeredVoters: parsed.data.registeredVoters,
      recordedInvalidVotes: parsed.data.recordedInvalidVotes,
      closesAt:
        parsed.data.closesAt === undefined
          ? undefined
          : parsed.data.closesAt
            ? new Date(parsed.data.closesAt)
            : null,
    },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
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

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const before = await prisma.election.findUnique({ where: { id } });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  await prisma.election.delete({ where: { id } });
  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "election.delete",
    entityType: "Election",
    entityId: id,
    summary: `Deleted election ${before.title} ${before.year}`,
    before,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ ok: true }));
}
