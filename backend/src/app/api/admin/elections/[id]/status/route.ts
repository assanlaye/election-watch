import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { electionRequiresEligibleVoters } from "@/lib/eligibleVoterPolicy";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  status: z.enum(["draft", "open", "closed"]),
  /** Optional new voting end — used when re-opening after the previous end expired. */
  closesAt: z.string().datetime().optional(),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function PATCH(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const access = await requireElectionAccess(req, id, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const before = await prisma.election.findUnique({
    where: { id },
    include: {
      _count: { select: { candidates: true, eligibleVoters: true } },
    },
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

  let nextClosesAt = before.closesAt;
  if (parsed.data.closesAt) {
    const parsedClose = new Date(parsed.data.closesAt);
    if (Number.isNaN(parsedClose.getTime())) {
      return withCors(
        req,
        Response.json({ error: "Invalid voting end time" }, { status: 400 }),
      );
    }
    nextClosesAt = parsedClose;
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
    if (!nextClosesAt) {
      return withCors(
        req,
        Response.json(
          { error: "Set a voting end time before publishing" },
          { status: 400 },
        ),
      );
    }
    if (nextClosesAt.getTime() <= Date.now()) {
      return withCors(
        req,
        Response.json(
          {
            error:
              "Voting end time is already past. Pick a new end time, then publish.",
            code: "closes_at_past",
          },
          { status: 400 },
        ),
      );
    }
    if (
      electionRequiresEligibleVoters(before) &&
      before._count.eligibleVoters < 1
    ) {
      return withCors(
        req,
        Response.json(
          {
            error:
              "Upload the IEC eligible-voter list (mat numbers) before opening voting",
          },
          { status: 400 },
        ),
      );
    }

    // Guarantee a campus station named after the union (ITCA, etc.).
    const stationName = (before.type || before.title || "").trim();
    if (stationName) {
      const existing = await prisma.pollingStation.findFirst({
        where: {
          electionId: id,
          name: { equals: stationName, mode: "insensitive" },
        },
      });
      if (!existing) {
        await prisma.pollingStation.create({
          data: {
            electionId: id,
            name: stationName,
            location: stationName,
          },
        });
      }
    }
  }

  const election = await prisma.election.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.closesAt && nextClosesAt
        ? { closesAt: nextClosesAt }
        : {}),
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "election.status",
    entityType: "Election",
    entityId: id,
    summary: `Set election status ${before.status} → ${election.status}`,
    before: { status: before.status, closesAt: before.closesAt },
    after: { status: election.status, closesAt: election.closesAt },
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ election }));
}
