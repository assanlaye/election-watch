import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { effectiveElectionStatus, publishedResultsLocked } from "@/lib/electionIntegrity";
import { electionOffersRosterChoice } from "@/lib/eligibleVoterPolicy";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { registeredVoterCount } from "@/lib/registeredVoters";
import { cacheDel } from "@/lib/ttlCache";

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
          eligibleVoters: true,
          partyCamps: true,
        },
      },
      candidates: {
        select: {
          id: true,
          name: true,
          position: true,
          party: true,
          photoUrl: true,
        },
        orderBy: [{ party: "asc" }, { position: "asc" }, { name: "asc" }],
      },
    },
  });
  if (!election) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }
  return withCors(
    req,
    Response.json({
      election: {
        ...election,
        status: effectiveElectionStatus(election.status, election.closesAt),
        registeredVoters: await registeredVoterCount(
          election,
          election._count.eligibleVoters,
        ),
        eligibleVoterCount: election._count.eligibleVoters,
        offersRosterChoice: electionOffersRosterChoice(election),
      },
    }),
  );
}

const patchSchema = z.object({
  title: z.string().min(1).optional(),
  type: z.string().optional(),
  showLiveResultsToPublic: z.boolean().optional(),
  /** false = all association students. ITCA, ECOMANSA and SoSHSA only. */
  requiresEligibleVoters: z.boolean().optional(),
  /** Editable while draft; locked once the election is open or closed. */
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

  const isDraft = before.status === "draft";

  if (!isDraft && parsed.data.closesAt !== undefined) {
    return withCors(
      req,
      Response.json(
        {
          error: "Voting end time cannot be changed after the election has started.",
          code: "closes_at_locked",
        },
        { status: 400 },
      ),
    );
  }

  const editsDraftDetails =
    parsed.data.title !== undefined ||
    parsed.data.type !== undefined ||
    parsed.data.showLiveResultsToPublic !== undefined ||
    parsed.data.requiresEligibleVoters !== undefined ||
    parsed.data.closesAt !== undefined;
  if (!editsDraftDetails) {
    return withCors(
      req,
      Response.json({ error: "No editable election fields provided" }, { status: 400 }),
    );
  }
  if (!isDraft) {
    return withCors(
      req,
      Response.json(
        {
          error: "Election details cannot be changed after the election has started.",
          code: "election_locked",
        },
        { status: 400 },
      ),
    );
  }

  const offersChoice = electionOffersRosterChoice({
    type: parsed.data.type ?? before.type,
    title: parsed.data.title ?? before.title,
  });
  if (parsed.data.requiresEligibleVoters === false && !offersChoice) {
    return withCors(
      req,
      Response.json(
        {
          error: "This election always needs a voter roster.",
          code: "roster_required",
        },
        { status: 400 },
      ),
    );
  }
  // Moving a draft to a union without the choice brings the roster rule back.
  const requiresEligibleVoters =
    parsed.data.type !== undefined &&
    parsed.data.type !== before.type &&
    !offersChoice
      ? true
      : parsed.data.requiresEligibleVoters;

  let closesAt: Date | null | undefined = undefined;
  if (parsed.data.closesAt !== undefined) {
    if (parsed.data.closesAt === null) {
      closesAt = null;
    } else {
      const next = new Date(parsed.data.closesAt);
      if (Number.isNaN(next.getTime()) || next.getTime() <= Date.now()) {
        return withCors(
          req,
          Response.json(
            { error: "Voting end time must be in the future" },
            { status: 400 },
          ),
        );
      }
      closesAt = next;
    }
  }

  const [election] = await prisma.election.updateManyAndReturn({
    where: { id, status: "draft" },
    data: {
      title: parsed.data.title,
      type: parsed.data.type,
      showLiveResultsToPublic: parsed.data.showLiveResultsToPublic,
      requiresEligibleVoters,
      ...(closesAt !== undefined ? { closesAt } : {}),
    },
  });
  if (!election) {
    return withCors(
      req,
      Response.json(
        { error: "The election changed while saving. Reload and try again." },
        { status: 409 },
      ),
    );
  }

  cacheDel("app-data:");
  cacheDel(`dashboard:${id}:`);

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

  const registeredVoters = await registeredVoterCount(
    election,
    await prisma.eligibleVoter.count({ where: { electionId: id } }),
  );
  return withCors(req, Response.json({ election: { ...election, registeredVoters } }));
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
      status: true,
      resultsPublishedAt: true,
      _count: {
        select: {
          candidates: true,
          ballots: true,
          announcements: true,
          stations: true,
          releases: true,
        },
      },
    },
  });
  if (!counts) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }
  if (publishedResultsLocked(counts) || counts._count.releases > 0) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Published elections cannot be deleted. Results remain permanent.",
        },
        { status: 403 },
      ),
    );
  }
  if (counts.status !== "draft" || counts._count.ballots > 0) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Only draft elections with no ballots or result releases can be deleted.",
        },
        { status: 409 },
      ),
    );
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
