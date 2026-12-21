import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  assertElectionStatusTransition,
  electionConfirmationLabel,
  electionConfirmationMatches,
} from "@/lib/electionIntegrity";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  status: z.enum(["draft", "open", "closed"]),
  confirmation: z.string().trim().optional(),
  reason: z.string().trim().max(500).optional(),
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

  const transitionError = assertElectionStatusTransition({
    from: before.status,
    to: parsed.data.status,
    published: Boolean(before.resultsPublishedAt),
  });
  if (transitionError) {
    return withCors(
      req,
      Response.json({ error: transitionError }, { status: 403 }),
    );
  }

  if (
    before.status !== parsed.data.status &&
    !electionConfirmationMatches(before, parsed.data.confirmation)
  ) {
    return withCors(
      req,
      Response.json(
        {
          error: `Type "${electionConfirmationLabel(before)}" to confirm this status change`,
          code: "confirmation_required",
        },
        { status: 400 },
      ),
    );
  }

  const closesEarly =
    before.status === "open" &&
    parsed.data.status === "closed" &&
    before.closesAt != null &&
    before.closesAt.getTime() > Date.now();
  if (closesEarly && !parsed.data.reason) {
    return withCors(
      req,
      Response.json(
        {
          error: "Give a reason when closing voting before its scheduled end time",
          code: "early_close_reason_required",
        },
        { status: 400 },
      ),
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
    if (before.requiresEligibleVoters && before._count.eligibleVoters < 1) {
      return withCors(
        req,
        Response.json(
          {
            error: "Upload the eligible voter roster before starting the election",
            code: "roster_required",
          },
          { status: 400 },
        ),
      );
    }
    if (!before.closesAt) {
      return withCors(
        req,
        Response.json(
          { error: "Set a voting end time before starting the election" },
          { status: 400 },
        ),
      );
    }
    if (before.closesAt.getTime() <= Date.now()) {
      return withCors(
        req,
        Response.json(
          {
            error:
              "Voting end time has passed. This election cannot be reopened.",
            code: "closes_at_past",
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
    after: {
      status: election.status,
      closesAt: election.closesAt,
      reason: parsed.data.reason ?? null,
      closedEarly: closesEarly,
    },
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ election }));
}
