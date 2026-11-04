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

const PARTIES = ["Alliance", "Coalition"] as const;
const GENDERS = ["Male", "Female"] as const;

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  position: z.string().min(1).optional(),
  department: z.string().optional(),
  faculty: z.string().optional(),
  party: z.enum(PARTIES).optional(),
  gender: z.enum(GENDERS).optional(),
  photoUrl: z.string().nullable().optional(),
  bannerImageUrl: z.string().nullable().optional(),
  manifesto: z.string().optional(),
  shortManifesto: z.string().optional(),
  manifestoPdfDataUrl: z.string().nullable().optional(),
  manifestoPdfName: z.string().nullable().optional(),
  yearLevel: z.string().optional(),
  achievementsJson: z.string().optional(),
});

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const before = await prisma.candidate.findUnique({ where: { id } });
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

  const nextPosition = parsed.data.position ?? before.position;
  const nextParty = parsed.data.party ?? before.party;
  if (nextPosition !== before.position || nextParty !== before.party) {
    const sameSeat = await prisma.candidate.findMany({
      where: {
        electionId: before.electionId,
        position: nextPosition,
        NOT: { id },
      },
      select: { id: true, name: true, party: true },
    });
    const partyTaken = sameSeat.find(
      (c) => c.party.trim().toLowerCase() === nextParty.toLowerCase(),
    );
    if (partyTaken) {
      return withCors(
        req,
        Response.json(
          {
            error: `${nextParty} already nominated ${partyTaken.name} for ${nextPosition}. Each party may run only one candidate per position.`,
          },
          { status: 409 },
        ),
      );
    }
    if (sameSeat.length >= 2) {
      return withCors(
        req,
        Response.json(
          {
            error: `${nextPosition} already has Alliance and Coalition nominees.`,
          },
          { status: 409 },
        ),
      );
    }
  }

  const candidate = await prisma.candidate.update({
    where: { id },
    data: {
      ...parsed.data,
      ...(parsed.data.party ? { independentColor: null } : {}),
    },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "candidate.update",
    entityType: "Candidate",
    entityId: id,
    summary: `Updated candidate ${candidate.name}`,
    before,
    after: candidate,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ candidate }));
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const before = await prisma.candidate.findUnique({ where: { id } });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  await prisma.candidate.delete({ where: { id } });
  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "candidate.delete",
    entityType: "Candidate",
    entityId: id,
    summary: `Deleted candidate ${before.name}`,
    before,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ ok: true }));
}
