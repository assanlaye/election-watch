import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { electionAllowsCandidateMutations } from "@/lib/eligibleVoterPolicy";
import {
  resolveFacultyForElection,
  resolvePositionForElection,
} from "@/lib/electionRules";
import { requireElectionAccess } from "@/lib/orgAccess";
import {
  activeCampsForElection,
  isIndependentParty,
} from "@/lib/partyCamps";
import { prisma } from "@/lib/prisma";
import { formatYearLevel } from "@/lib/yearLevel";
import { pickRandomIndependentColor } from "@/marble-admin/admin/candidateFormUtils";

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
  independentColor: z.string().nullable().optional(),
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

  // Light row for auth + conflict checks — blobs only loaded if the patch sets them.
  const before = await prisma.candidate.findUnique({
    where: { id },
    select: {
      id: true,
      electionId: true,
      name: true,
      position: true,
      department: true,
      faculty: true,
      party: true,
      gender: true,
      independentColor: true,
      shortManifesto: true,
      manifesto: true,
      manifestoPdfName: true,
      yearLevel: true,
      achievementsJson: true,
      createdAt: true,
      updatedAt: true,
    },
  });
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
  const nextParty = (parsed.data.party ?? before.party).trim();
  const nextPartyLower = nextParty.toLowerCase();
  const partyChanged = nextParty !== before.party;
  const seatChanged =
    nextPosition !== before.position || partyChanged;
  const needsIndependentCheck =
    partyChanged && isIndependentParty(nextParty);
  const needsCamps =
    Boolean(parsed.data.party) || isIndependentParty(nextParty);

  // Camps + conflict rows in parallel (was up to 4 sequential queries).
  const [camps, conflictRows] = await Promise.all([
    needsCamps
      ? activeCampsForElection(before.electionId, election)
      : Promise.resolve(
          [] as { name: string; color: string }[],
        ),
    seatChanged || needsIndependentCheck
      ? prisma.candidate.findMany({
          where: {
            electionId: before.electionId,
            NOT: { id },
            OR: [
              ...(seatChanged ? [{ position: nextPosition }] : []),
              ...(needsIndependentCheck
                ? [
                    {
                      party: {
                        equals: nextParty,
                        mode: "insensitive" as const,
                      },
                    },
                  ]
                : []),
            ],
          },
          select: { id: true, name: true, party: true, position: true },
        })
      : Promise.resolve(
          [] as {
            id: string;
            name: string;
            party: string;
            position: string;
          }[],
        ),
  ]);

  if (parsed.data.party) {
    if (!camps.some((c) => c.name.toLowerCase() === nextPartyLower)) {
      return withCors(
        req,
        Response.json(
          {
            error: `Party must be one of: ${camps.map((c) => c.name).join(", ")}`,
          },
          { status: 400 },
        ),
      );
    }
  }

  if (needsIndependentCheck) {
    const existingIndependent = conflictRows.find(
      (c) => c.party.trim().toLowerCase() === nextPartyLower,
    );
    if (existingIndependent) {
      return withCors(
        req,
        Response.json(
          {
            error: `${nextParty} already has ${existingIndependent.name} (${existingIndependent.position}). Each Independent party may run only one candidate.`,
          },
          { status: 409 },
        ),
      );
    }
  }

  if (seatChanged) {
    const partyTaken = conflictRows.find(
      (c) =>
        c.position === nextPosition &&
        c.party.trim().toLowerCase() === nextPartyLower,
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
  }

  const campColor =
    camps.find((c) => c.name.toLowerCase() === nextPartyLower)?.color ??
    null;

  const nextIndependentColor = parsed.data.party
    ? isIndependentParty(parsed.data.party)
      ? parsed.data.independentColor?.trim() ||
        before.independentColor ||
        campColor ||
        pickRandomIndependentColor().hex
      : null
    : parsed.data.independentColor !== undefined
      ? parsed.data.independentColor
      : undefined;

  // Only persist fresh data: uploads; ignore media-route placeholders.
  const sanitizeUpload = (v: string | null | undefined) => {
    if (v === undefined) return undefined;
    if (v === null) return null;
    return v.startsWith("data:") ? v : undefined;
  };
  const {
    photoUrl: rawPhoto,
    bannerImageUrl: rawBanner,
    manifestoPdfDataUrl: rawPdf,
    yearLevel: rawYear,
    ...rest
  } = parsed.data;

  const candidate = await prisma.candidate.update({
    where: { id },
    data: {
      ...rest,
      position: nextPosition,
      faculty: facultyResolved.faculty,
      ...(rawYear !== undefined
        ? { yearLevel: formatYearLevel(rawYear) }
        : {}),
      ...(nextIndependentColor !== undefined
        ? { independentColor: nextIndependentColor }
        : {}),
      ...(sanitizeUpload(rawPhoto) !== undefined
        ? { photoUrl: sanitizeUpload(rawPhoto) }
        : {}),
      ...(sanitizeUpload(rawBanner) !== undefined
        ? { bannerImageUrl: sanitizeUpload(rawBanner) }
        : {}),
      ...(sanitizeUpload(rawPdf) !== undefined
        ? { manifestoPdfDataUrl: sanitizeUpload(rawPdf) }
        : {}),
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

    const before = await prisma.candidate.findUnique({
      where: { id },
      select: {
        id: true,
        electionId: true,
        name: true,
        position: true,
        party: true,
      },
    });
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
