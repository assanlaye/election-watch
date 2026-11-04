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
  const stations = await prisma.pollingStation.findMany({
    where: electionId ? { electionId } : undefined,
    orderBy: { name: "asc" },
  });
  return withCors(req, Response.json({ stations }));
}

const createSchema = z.object({
  electionId: z.string().min(1),
  name: z.string().min(1),
  location: z.string().optional(),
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

  try {
    const station = await prisma.pollingStation.create({
      data: {
        electionId: parsed.data.electionId,
        name: parsed.data.name,
        location: parsed.data.location ?? "",
      },
    });

    await writeAudit({
      actorId: auth.userId,
      actorUsername: auth.session.username,
      action: "station.create",
      entityType: "PollingStation",
      entityId: station.id,
      summary: `Created station ${station.name}`,
      after: station,
      ip: clientIp(req.headers),
    });

    return withCors(req, Response.json({ station }, { status: 201 }));
  } catch {
    return withCors(
      req,
      Response.json({ error: "Station name already exists" }, { status: 409 }),
    );
  }
}
