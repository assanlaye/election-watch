import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { ELECTION_TYPES } from "@/lib/electionTypes";
import { prisma } from "@/lib/prisma";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof Response) return withCors(req, auth);

  const elections = await prisma.election.findMany({
    orderBy: [{ year: "desc" }, { updatedAt: "desc" }],
  });
  return withCors(req, Response.json({ elections, types: ELECTION_TYPES }));
}

const createSchema = z.object({
  title: z.string().min(1),
  year: z.string().min(4),
  type: z.string().default("UTGSU"),
  registeredVoters: z.number().int().nonnegative().optional(),
  /** ISO or local datetime string — when online voting must end. */
  closesAt: z.string().min(1),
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

  const type = ELECTION_TYPES.includes(
    parsed.data.type as (typeof ELECTION_TYPES)[number],
  )
    ? parsed.data.type
    : parsed.data.title;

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
    const election = await prisma.election.create({
      data: {
        title: parsed.data.title,
        year: parsed.data.year,
        type,
        status: "draft",
        registeredVoters: parsed.data.registeredVoters ?? 0,
        closesAt,
      },
    });

    await writeAudit({
      actorId: auth.userId,
      actorUsername: auth.session.username,
      action: "election.create",
      entityType: "Election",
      entityId: election.id,
      summary: `Created election ${election.title} ${election.year}`,
      after: election,
      ip: clientIp(req.headers),
    });

    return withCors(req, Response.json({ election }, { status: 201 }));
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not create election";
    return withCors(
      req,
      Response.json({ error: message }, { status: 500 }),
    );
  }
}
