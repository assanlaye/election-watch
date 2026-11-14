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
import {
  requireAdminContext,
  requireElectionAccess,
  scopedElectionWhere,
} from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { formatYearLevel } from "@/lib/yearLevel";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const ctx = await requireAdminContext(req);
  if (ctx instanceof Response) return withCors(req, ctx);

  const electionId = new URL(req.url).searchParams.get("electionId");
  if (electionId) {
    const access = await requireElectionAccess(req, electionId);
    if (access instanceof Response) return withCors(req, access);
  }

  const candidates = await prisma.candidate.findMany({
    where: electionId
      ? { electionId }
      : { election: scopedElectionWhere(ctx) },
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
  return withCors(req, Response.json({ candidates }));
}

const GENDERS = ["Male", "Female"] as const;

const createSchema = z.object({
  electionId: z.string().min(1),
  name: z.string().min(1),
  position: z.string().min(1),
  department: z.string().optional(),
  faculty: z.string().optional(),
  party: z.string().min(1),
  gender: z.enum(GENDERS),
  photoUrl: z.string().nullable().optional(),
  bannerImageUrl: z.string().nullable().optional(),
  manifesto: z.string().optional(),
  shortManifesto: z.string().optional(),
  manifestoPdfDataUrl: z.string().nullable().optional(),
  manifestoPdfName: z.string().nullable().optional(),
  yearLevel: z.string().optional(),
  achievementsJson: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const access = await requireElectionAccess(
    req,
    parsed.data.electionId,
    ["chairman", "unit_admin"],
  );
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

  const allowedParties = partiesForElection(election);
  if (
    !allowedParties.some(
      (p) => p.toLowerCase() === parsed.data.party.trim().toLowerCase(),
    )
  ) {
    return withCors(
      req,
      Response.json(
        {
          error: `Party must be one of: ${allowedParties.join(", ")}`,
        },
        { status: 400 },
      ),
    );
  }

  const facultyResolved = resolveFacultyForElection(
    election,
    parsed.data.faculty,
  );
  if (facultyResolved.error) {
    return withCors(
      req,
      Response.json({ error: facultyResolved.error }, { status: 400 }),
    );
  }

  const positionResolved = resolvePositionForElection(
    election,
    parsed.data.position,
  );
  if (positionResolved.error) {
    return withCors(
      req,
      Response.json({ error: positionResolved.error }, { status: 400 }),
    );
  }

  // One nominee per party per seat (exactly two camps allowed).
  const sameSeat = await prisma.candidate.findMany({
    where: {
      electionId: parsed.data.electionId,
      position: positionResolved.position,
    },
    select: { id: true, name: true, party: true },
  });
  const partyTaken = sameSeat.find(
    (c) => c.party.trim().toLowerCase() === parsed.data.party.toLowerCase(),
  );
  if (partyTaken) {
    return withCors(
      req,
      Response.json(
        {
          error: `${parsed.data.party} already nominated ${partyTaken.name} for ${parsed.data.position}. Each party may run only one candidate per position.`,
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
          error: `${parsed.data.position} already has nominees from both parties.`,
        },
        { status: 409 },
      ),
    );
  }

  const candidate = await prisma.candidate.create({
    data: {
      electionId: parsed.data.electionId,
      name: parsed.data.name,
      position: positionResolved.position,
      department: parsed.data.department ?? "",
      faculty: facultyResolved.faculty,
      party: parsed.data.party,
      gender: parsed.data.gender,
      independentColor: null,
      photoUrl: parsed.data.photoUrl ?? null,
      bannerImageUrl: parsed.data.bannerImageUrl ?? null,
      manifesto: parsed.data.manifesto ?? "",
      shortManifesto: parsed.data.shortManifesto ?? "",
      manifestoPdfDataUrl: parsed.data.manifestoPdfDataUrl ?? null,
      manifestoPdfName: parsed.data.manifestoPdfName ?? null,
      yearLevel: formatYearLevel(parsed.data.yearLevel ?? ""),
      achievementsJson: parsed.data.achievementsJson ?? "[]",
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "candidate.create",
    entityType: "Candidate",
    entityId: candidate.id,
    summary: `Created candidate ${candidate.name} (${candidate.position})`,
    after: candidate,
    unitCode: election.type || election.title,
    ip: clientIp(req.headers),
  });
  return withCors(req, Response.json({ candidate }, { status: 201 }));
}
