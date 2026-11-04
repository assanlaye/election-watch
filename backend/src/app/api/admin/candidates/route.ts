import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return withCors(req, auth);

  const electionId = new URL(req.url).searchParams.get("electionId");
  const candidates = await prisma.candidate.findMany({
    where: electionId ? { electionId } : undefined,
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
  return withCors(req, Response.json({ candidates }));
}

const PARTIES = ["Alliance", "Coalition"] as const;
const GENDERS = ["Male", "Female"] as const;

const createSchema = z.object({
  electionId: z.string().min(1),
  name: z.string().min(1),
  position: z.string().min(1),
  department: z.string().optional(),
  faculty: z.string().optional(),
  party: z.enum(PARTIES).default("Alliance"),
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
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);

  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const election = await prisma.election.findUnique({
    where: { id: parsed.data.electionId },
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "Election not found" }, { status: 404 }),
    );
  }

  // One nominee per party per seat (Alliance + Coalition allowed; not two from same party).
  const sameSeat = await prisma.candidate.findMany({
    where: {
      electionId: parsed.data.electionId,
      position: parsed.data.position,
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
          error: `${parsed.data.position} already has Alliance and Coalition nominees.`,
        },
        { status: 409 },
      ),
    );
  }

  const candidate = await prisma.candidate.create({
    data: {
      electionId: parsed.data.electionId,
      name: parsed.data.name,
      position: parsed.data.position,
      department: parsed.data.department ?? "",
      faculty: parsed.data.faculty ?? "",
      party: parsed.data.party,
      gender: parsed.data.gender,
      independentColor: null,
      photoUrl: parsed.data.photoUrl ?? null,
      bannerImageUrl: parsed.data.bannerImageUrl ?? null,
      manifesto: parsed.data.manifesto ?? "",
      shortManifesto: parsed.data.shortManifesto ?? "",
      manifestoPdfDataUrl: parsed.data.manifestoPdfDataUrl ?? null,
      manifestoPdfName: parsed.data.manifestoPdfName ?? null,
      yearLevel: parsed.data.yearLevel ?? "",
      achievementsJson: parsed.data.achievementsJson ?? "[]",
    },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "candidate.create",
    entityType: "Candidate",
    entityId: candidate.id,
    summary: `Created candidate ${candidate.name} (${candidate.position})`,
    after: candidate,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ candidate }, { status: 201 }));
}
