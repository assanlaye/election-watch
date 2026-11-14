import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { electionAllowsCandidateMutations } from "@/lib/eligibleVoterPolicy";
import {
  partiesForElection,
  resolveFacultyForElection,
  resolvePositionForElection,
} from "@/lib/electionRules";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { formatYearLevel } from "@/lib/yearLevel";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

const GENDERS = ["Male", "Female"] as const;

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  position: z.string().min(1).optional(),
  department: z.string().optional(),
  faculty: z.string().optional(),
  party: z.string().min(1).optional(),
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

export async function PATCH(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;

  const before = await prisma.candidate.findUnique({ where: { id } });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const access = await requireElectionAccess(req, before.electionId, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx, election } = access;

  if (!electionAllowsCandidateMutations(election)) {
    return withCors(
      req,
      Response.json(
        {
          error:
            "Candidates can only be changed while the election is in draft",
        },
        { status: 403 },
      ),
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const allowedParties = partiesForElection(election);
  if (parsed.data.party) {
    if (
      !allowedParties.some(
        (p) => p.toLowerCase() === parsed.data.party!.trim().toLowerCase(),
      )
    ) {
      return withCors(
        req,
        Response.json(
          { error: `Party must be one of: ${allowedParties.join(", ")}` },
          { status: 400 },
        ),
      );
    }
  }

  const facultyResolved = resolveFacultyForElection(
    election,
    parsed.data.faculty ?? before.faculty,
  );
  if (facultyResolved.error) {
    return withCors(
      req,
      Response.json({ error: facultyResolved.error }, { status: 400 }),
    );
  }

  const positionResolved = resolvePositionForElection(
    election,
    parsed.data.position ?? before.position,
  );
  if (positionResolved.error) {
    return withCors(
      req,
      Response.json({ error: positionResolved.error }, { status: 400 }),
    );
  }

  const nextPosition = positionResolved.position;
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
            error: `${nextPosition} already has nominees from both parties.`,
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
      position: nextPosition,
      faculty: facultyResolved.faculty,
      ...(parsed.data.yearLevel !== undefined
        ? { yearLevel: formatYearLevel(parsed.data.yearLevel) }
        : {}),
      ...(parsed.data.party ? { independentColor: null } : {}),
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "candidate.update",
    entityType: "Candidate",
    entityId: id,
    summary: `Updated candidate ${candidate.name}`,
    before,
    after: candidate,
    ip: clientIp(req.headers),
    unitCode: election.type || election.title,
  });

  return withCors(req, Response.json({ candidate }));
}

export async function DELETE(req: NextRequest, routeCtx: Ctx) {
  try {
    const { id } = await routeCtx.params;

    const before = await prisma.candidate.findUnique({ where: { id } });
    if (!before) {
      return withCors(
        req,
        Response.json({ error: "Not found" }, { status: 404 }),
      );
    }

    const access = await requireElectionAccess(req, before.electionId, [
      "chairman",
      "unit_admin",
    ]);
    if (access instanceof Response) return withCors(req, access);
    const { ctx, election } = access;

    if (!electionAllowsCandidateMutations(election)) {
      return withCors(
        req,
        Response.json(
          {
            error:
              "Candidates can only be changed while the election is in draft",
          },
          { status: 403 },
        ),
      );
    }

    await prisma.candidate.delete({ where: { id } });

    await writeAudit({
      actorId: ctx.userId,
      actorUsername: ctx.session.username,
      action: "candidate.delete",
      entityType: "Candidate",
      entityId: id,
      summary: `Deleted candidate ${before.name}`,
      before,
      ip: clientIp(req.headers),
      unitCode: election.type || election.title,
    });

    return withCors(req, Response.json({ ok: true }));
  } catch (err) {
    console.error("DELETE /api/admin/candidates/[id] failed:", err);
    const message =
      err instanceof Error ? err.message : "Could not delete candidate";
    return withCors(
      req,
      Response.json({ error: message }, { status: 500 }),
    );
  }
}
