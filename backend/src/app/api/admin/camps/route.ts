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
  const camps = await prisma.partyCamp.findMany({
    where: electionId ? { electionId } : undefined,
    orderBy: { name: "asc" },
  });
  return withCors(req, Response.json({ camps }));
}

const createSchema = z.object({
  electionId: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  motto: z.string().optional(),
  color: z.string().optional(),
  flagBearerName: z.string().optional(),
  logoDataUrl: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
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

  const camp = await prisma.partyCamp.create({
    data: {
      electionId: parsed.data.electionId,
      name: parsed.data.name,
      shortName: parsed.data.shortName,
      motto: parsed.data.motto ?? "",
      color: parsed.data.color ?? "#1e3a5f",
      flagBearerName: parsed.data.flagBearerName ?? "",
      logoDataUrl: parsed.data.logoDataUrl ?? null,
      isActive: parsed.data.isActive ?? true,
    },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "camp.create",
    entityType: "PartyCamp",
    entityId: camp.id,
    summary: `Created party/camp ${camp.shortName}`,
    after: camp,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ camp }, { status: 201 }));
}
