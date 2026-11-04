import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  status: z.enum(["draft", "open", "closed"]),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const before = await prisma.election.findUnique({
    where: { id },
    include: { _count: { select: { candidates: true } } },
  });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: "status must be draft|open|closed" }, { status: 400 }),
    );
  }

  if (parsed.data.status === "open") {
    if (before._count.candidates < 1) {
      return withCors(
        req,
        Response.json(
          { error: "Add candidates before publishing the election for voting" },
          { status: 400 },
        ),
      );
    }
    if (!before.closesAt) {
      return withCors(
        req,
        Response.json(
          { error: "Set a voting end time before publishing" },
          { status: 400 },
        ),
      );
    }
    if (before.closesAt.getTime() <= Date.now()) {
      return withCors(
        req,
        Response.json(
          { error: "Voting end time is already past — update closesAt first" },
          { status: 400 },
        ),
      );
    }
  }

  const election = await prisma.election.update({
    where: { id },
    data: { status: parsed.data.status },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "election.status",
    entityType: "Election",
    entityId: id,
    summary: `Set election status ${before.status} → ${election.status}`,
    before: { status: before.status },
    after: { status: election.status },
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ election }));
}
