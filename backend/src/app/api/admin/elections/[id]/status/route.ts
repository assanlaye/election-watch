import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  assertElectionStatusTransition,
  electionConfirmationLabel,
  electionConfirmationMatches,
} from "@/lib/electionIntegrity";
import { announceElectionOpened } from "@/lib/electionOpened";
import { requireElectionAccess } from "@/lib/orgAccess";
import { notifyLiveResults } from "@/lib/livePublicResults";
import { prisma } from "@/lib/prisma";
import { registeredVoterCount } from "@/lib/registeredVoters";
import { cacheDel } from "@/lib/ttlCache";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.object({
  status: z.enum(["draft", "open", "closed"]),
  confirmation: z.string().trim().optional(),
  expectedShowLiveResultsToPublic: z.boolean().optional(),
  /** What the admin reviewed, so voting cannot open to a different group. */
  expectedRequiresEligibleVoters: z.boolean().optional(),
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

  if (!electionConfirmationMatches(before, parsed.data.confirmation)) {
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

  if (before._count.candidates < 1) {
    return withCors(
      req,
      Response.json(
        { error: "Add candidates before starting voting" },
        { status: 400 },
      ),
    );
  }
  const usesRoster =
    parsed.data.expectedRequiresEligibleVoters ?? before.requiresEligibleVoters;
  if (usesRoster && before._count.eligibleVoters < 1) {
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
            "Set a future voting end time before starting the election.",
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

  const [election] = await prisma.election.updateManyAndReturn({
    where: {
      id,
      status: "draft",
      requiresEligibleVoters: usesRoster,
      closesAt: { equals: before.closesAt, gt: new Date() },
      ...(parsed.data.expectedShowLiveResultsToPublic !== undefined
        ? { showLiveResultsToPublic: parsed.data.expectedShowLiveResultsToPublic }
        : {}),
    },
    data: {
      status: "open",
    },
  });
  if (!election) {
    return withCors(
      req,
      Response.json(
        { error: "The election changed. Reload and review its settings before continuing." },
        { status: 409 },
      ),
    );
  }
  // Only the request that moved draft to open gets here, so this runs once.
  await announceElectionOpened(election, {
    role: ctx.role,
    username: ctx.session.username,
  });
  cacheDel("app-data:");
  cacheDel(`results-stream:${id}`);
  notifyLiveResults(id);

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
      requiresEligibleVoters: election.requiresEligibleVoters,
      showLiveResultsToPublic: election.showLiveResultsToPublic,
    },
    ip: clientIp(req.headers),
  });

  const registeredVoters = await registeredVoterCount(
    election,
    await prisma.eligibleVoter.count({ where: { electionId: id } }),
  );
  return withCors(req, Response.json({ election: { ...election, registeredVoters } }));
}
