import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { effectiveElectionStatus } from "@/lib/electionIntegrity";
import {
  electionOffersRosterChoice,
  electionRequiresEligibleVoters,
} from "@/lib/eligibleVoterPolicy";
import { ELECTION_TYPES } from "@/lib/electionTypes";
import {
  electionInScope,
  requireAdminContext,
  scopedElectionWhere,
} from "@/lib/orgAccess";
import { defaultCampsForElectionType } from "@/lib/partyCamps";
import { prisma } from "@/lib/prisma";
import { registeredVoterCount } from "@/lib/registeredVoters";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req);
  if (ctx instanceof Response) return withCors(req, ctx);

  // Never pull resultsSnapshotJson on the elections picker — it can be multi‑MB.
  const elections = await prisma.election.findMany({
    where: scopedElectionWhere(ctx),
    orderBy: [{ year: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      organizationUnitId: true,
      status: true,
      resultsPublishedAt: true,
      resultsSnapshotHash: true,
      showLiveResultsToPublic: true,
      requiresEligibleVoters: true,
      closesAt: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { eligibleVoters: true, candidates: true } },
    },
  });

  const types = ELECTION_TYPES.filter((t) =>
    ctx.allowedUnitCodes.includes(t),
  );

  return withCors(
    req,
    Response.json({
      elections: await Promise.all(elections.map(async (el) => ({
        ...el,
        status: effectiveElectionStatus(el.status, el.closesAt),
        registeredVoters: await registeredVoterCount(el, el._count.eligibleVoters),
        eligibleVoterCount: el._count.eligibleVoters,
        candidateCount: el._count.candidates,
        requiresEligibleVoters: electionRequiresEligibleVoters(el),
        offersRosterChoice: electionOffersRosterChoice(el),
      }))),
      types,
      assignments: ctx.assignments,
      isUniversityAdmin: ctx.isUniversityAdmin,
      allowedUnitCodes: ctx.allowedUnitCodes,
    }),
  );
}

const createSchema = z.object({
  title: z.string().min(1),
  year: z.string().min(4),
  type: z.string().default("UTGSU"),
  /** ISO or local datetime string — when online voting must end. */
  closesAt: z.string().min(1),
  showLiveResultsToPublic: z.boolean().optional().default(false),
});

export async function POST(req: NextRequest) {
  const ctx = await requireAdminContext(req, ["chairman", "unit_admin"]);
  if (ctx instanceof Response) return withCors(req, ctx);

  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  let type = ELECTION_TYPES.includes(
    parsed.data.type as (typeof ELECTION_TYPES)[number],
  )
    ? parsed.data.type
    : parsed.data.title;

  if (!ctx.allowedUnitCodes.includes(type)) {
    type = ctx.allowedUnitCodes[0]!;
  }

  if (!electionInScope({ type, title: parsed.data.title }, ctx)) {
    return withCors(
      req,
      Response.json(
        { error: "You can only create elections for your assigned organization" },
        { status: 403 },
      ),
    );
  }

  const unit = await prisma.organizationUnit.findUnique({
    where: { code: type },
  });

  const existing = await prisma.election.findUnique({
    where: {
      title_year: {
        title: parsed.data.title,
        year: parsed.data.year,
      },
    },
  });
  if (existing) {
    return withCors(
      req,
      Response.json(
        { error: "Election with this title and year already exists" },
        { status: 409 },
      ),
    );
  }

  const closesAt = new Date(parsed.data.closesAt);
  if (Number.isNaN(closesAt.getTime())) {
    return withCors(
      req,
      Response.json({ error: "Invalid voting end time" }, { status: 400 }),
    );
  }
  if (closesAt.getTime() <= Date.now()) {
    return withCors(
      req,
      Response.json(
        { error: "Voting end time must be in the future" },
        { status: 400 },
      ),
    );
  }

  try {
    const defaultCamps = defaultCampsForElectionType({ type, title: parsed.data.title });
    const election = await prisma.election.create({
      data: {
        title: parsed.data.title,
        year: parsed.data.year,
        type,
        organizationUnitId: unit?.id,
        status: "draft",
        showLiveResultsToPublic: parsed.data.showLiveResultsToPublic,
        // A roster is required before opening, except that ECOMANSA and
        // SoSHSA start as open to all their students until the admin changes it.
        requiresEligibleVoters: !electionOffersRosterChoice({ type }),
        closesAt,
        // Default campus station (e.g. ITCA) so online ballots have a home.
        stations: {
          create: {
            name: type,
            location: type,
          },
        },
        // SU → Alliance/Coalition; ITCA → Dynamic/IE;
        // ECOMANSA → Competences/Salvation; SoSHSA → Red/Blue.
        partyCamps: {
          create: defaultCamps.map((camp) => ({
            name: camp.name,
            shortName: camp.shortName,
            motto: camp.motto,
            color: camp.color,
            isActive: true,
          })),
        },
      },
    });

    await writeAudit({
      actorId: ctx.userId,
      actorUsername: ctx.session.username,
      action: "election.create",
      entityType: "Election",
      entityId: election.id,
      summary: `Created election ${election.title} ${election.year}`,
      after: election,
      unitCode: election.type || election.title,
      ip: clientIp(req.headers),
    });

    return withCors(
      req,
      Response.json({ election: { ...election, registeredVoters: 0 } }, { status: 201 }),
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not create election";
    return withCors(
      req,
      Response.json({ error: message }, { status: 500 }),
    );
  }
}
