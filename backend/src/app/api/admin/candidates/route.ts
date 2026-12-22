import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { candidatePhotoApiPath } from "@/lib/candidatePhotos";
import { preflight, withCors } from "@/lib/cors";
import { electionAllowsCandidateMutations } from "@/lib/eligibleVoterPolicy";
import {
  canonicalizePosition,
  positionsMatch,
  resolveFacultyForElection,
  resolvePositionForElection,
} from "@/lib/electionRules";
import {
  requireAdminContext,
  requireElectionAccess,
} from "@/lib/orgAccess";
import {
  activeCampsForElection,
  isIndependentParty,
} from "@/lib/partyCamps";
import { prisma } from "@/lib/prisma";
import { cacheDel } from "@/lib/ttlCache";
import { formatYearLevel } from "@/lib/yearLevel";
import { pickRandomIndependentColor } from "@/marble-admin/admin/candidateFormUtils";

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

  // One round-trip: metadata + hasPhoto/hasBanner flags (never load image blobs).
  const scoped = electionId
    ? Prisma.sql`c."electionId" = ${electionId}`
    : Prisma.sql`c."electionId" IN (
        SELECT e.id FROM "Election" e
        WHERE e.type IN (${Prisma.join(ctx.allowedUnitCodes)})
           OR e.title IN (${Prisma.join(ctx.allowedUnitCodes)})
      )`;

  const rows = await prisma.$queryRaw<
    {
      id: string;
      electionId: string;
      name: string;
      position: string;
      department: string;
      faculty: string;
      party: string;
      gender: string;
      independentColor: string | null;
      shortManifesto: string;
      manifesto: string;
      manifestoPdfName: string | null;
      achievementsJson: string;
      yearLevel: string;
      createdAt: Date;
      updatedAt: Date;
      hasPhoto: boolean;
      hasBanner: boolean;
    }[]
  >`
    SELECT
      c.id,
      c."electionId",
      c.name,
      c.position,
      c.department,
      c.faculty,
      c.party,
      c.gender,
      c."independentColor",
      c."shortManifesto",
      c.manifesto,
      c."manifestoPdfName",
      c."achievementsJson",
      c."yearLevel",
      c."createdAt",
      c."updatedAt",
      (
        c."photoUrl" IS NOT NULL AND length(c."photoUrl") > 0
      ) AS "hasPhoto",
      (
        c."bannerImageUrl" IS NOT NULL AND length(c."bannerImageUrl") > 0
      ) AS "hasBanner"
    FROM "Candidate" c
    WHERE ${scoped}
    ORDER BY c.position ASC, c.name ASC
  `;

  return withCors(
    req,
    Response.json({
      candidates: rows.map((c) => ({
        id: c.id,
        electionId: c.electionId,
        name: c.name,
        position: canonicalizePosition(c.position),
        department: c.department,
        faculty: c.faculty,
        party: c.party,
        gender: c.gender,
        independentColor: c.independentColor,
        shortManifesto: c.shortManifesto,
        manifesto: c.manifesto,
        manifestoPdfName: c.manifestoPdfName,
        achievementsJson: c.achievementsJson,
        yearLevel: c.yearLevel,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        photoUrl: c.hasPhoto
          ? candidatePhotoApiPath(c.id, c.updatedAt)
          : null,
        bannerImageUrl: c.hasBanner
          ? `/api/public/candidates/${c.id}/banner`
          : null,
        manifestoPdfDataUrl: c.manifestoPdfName
          ? `/api/public/candidates/${c.id}/manifesto-pdf`
          : null,
      })),
    }),
  );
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
  independentColor: z.string().nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  bannerImageUrl: z.string().nullable().optional(),
  manifesto: z.string().optional(),
  shortManifesto: z.string().optional(),
  manifestoPdfDataUrl: z.string().nullable().optional(),
  manifestoPdfName: z.string().nullable().optional(),
  yearLevel: z.string().optional(),
  unopposed: z.boolean().optional(),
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
            "Candidates can only be changed while the election is draft",
        },
        { status: 403 },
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

  const party = parsed.data.party.trim();
  const independent = isIndependentParty(party);
  const partyLower = party.toLowerCase();

  // Camps + conflict candidates in parallel (was 3–5 sequential queries).
  const [camps, conflictRows] = await Promise.all([
    activeCampsForElection(parsed.data.electionId, election),
    prisma.candidate.findMany({
      // Full slate — position aliases (Logistic vs Logistics) are compared in JS.
      where: { electionId: parsed.data.electionId },
      select: { id: true, name: true, party: true, position: true },
    }),
  ]);

  if (!camps.some((c) => c.name.toLowerCase() === partyLower)) {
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

  if (independent) {
    const existingIndependent = conflictRows.find(
      (c) => c.party.trim().toLowerCase() === partyLower,
    );
    if (existingIndependent) {
      return withCors(
        req,
        Response.json(
          {
            error: `${party} already has ${existingIndependent.name} (${existingIndependent.position}). Each Independent party may run only one candidate.`,
          },
          { status: 409 },
        ),
      );
    }
  }

  const partyTaken = conflictRows.find(
    (c) =>
      positionsMatch(c.position, positionResolved.position) &&
      c.party.trim().toLowerCase() === partyLower,
  );
  if (partyTaken) {
    return withCors(
      req,
      Response.json(
        {
          error: `${party} already nominated ${partyTaken.name} for ${parsed.data.position}. Each party may run only one candidate per position.`,
        },
        { status: 409 },
      ),
    );
  }

  const campColor =
    camps.find((c) => c.name.toLowerCase() === partyLower)?.color ?? null;

  const independentColor = independent
    ? parsed.data.independentColor?.trim() ||
      campColor ||
      pickRandomIndependentColor().hex
    : null;

  // Accept data: uploads; ignore media-route placeholders from the admin list.
  const keepUpload = (v: string | null | undefined) =>
    v?.startsWith("data:") ? v : null;
  const photoUrl = keepUpload(parsed.data.photoUrl);
  const bannerImageUrl = keepUpload(parsed.data.bannerImageUrl);
  const manifestoPdfDataUrl = keepUpload(parsed.data.manifestoPdfDataUrl);

  const candidate = await prisma.candidate.create({
    data: {
      electionId: parsed.data.electionId,
      name: parsed.data.name,
      position: positionResolved.position,
      department: parsed.data.department ?? "",
      faculty: facultyResolved.faculty,
      party,
      gender: parsed.data.gender,
      independentColor,
      photoUrl,
      bannerImageUrl,
      manifesto: parsed.data.manifesto ?? "",
      shortManifesto: parsed.data.shortManifesto ?? "",
      manifestoPdfDataUrl,
      manifestoPdfName: manifestoPdfDataUrl
        ? (parsed.data.manifestoPdfName ?? null)
        : null,
      yearLevel: formatYearLevel(parsed.data.yearLevel ?? ""),
      unopposed: parsed.data.unopposed ?? false,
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
  cacheDel("app-data:");
  cacheDel("dashboard:");
  cacheDel(`tallies:${parsed.data.electionId}:`);
  return withCors(req, Response.json({ candidate }, { status: 201 }));
}
