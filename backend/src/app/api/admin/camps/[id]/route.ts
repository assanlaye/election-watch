import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

const patchSchema = z.object({
  name: z.string().min(1).optional(),
  shortName: z.string().min(1).optional(),
  motto: z.string().optional(),
  color: z.string().optional(),
  flagBearerName: z.string().optional(),
  logoDataUrl: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const existing = await prisma.partyCamp.findUnique({
    where: { id },
    select: {
      id: true,
      electionId: true,
      name: true,
      shortName: true,
      motto: true,
      color: true,
      flagBearerName: true,
      isActive: true,
    },
  });
  if (!existing) {
    return withCors(
      req,
      Response.json({ error: "Party not found" }, { status: 404 }),
    );
  }

  const access = await requireElectionAccess(req, existing.electionId, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const json = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const logo =
    parsed.data.logoDataUrl === undefined
      ? undefined
      : parsed.data.logoDataUrl === null
        ? null
        : parsed.data.logoDataUrl.startsWith("data:")
          ? parsed.data.logoDataUrl
          : undefined; // ignore media-route preview URLs

  const camp = await prisma.partyCamp.update({
    where: { id },
    data: {
      ...(parsed.data.name != null ? { name: parsed.data.name } : {}),
      ...(parsed.data.shortName != null
        ? { shortName: parsed.data.shortName }
        : {}),
      ...(parsed.data.motto != null ? { motto: parsed.data.motto } : {}),
      ...(parsed.data.color != null ? { color: parsed.data.color } : {}),
      ...(parsed.data.flagBearerName != null
        ? { flagBearerName: parsed.data.flagBearerName }
        : {}),
      ...(logo !== undefined ? { logoDataUrl: logo } : {}),
      ...(parsed.data.isActive != null
        ? { isActive: parsed.data.isActive }
        : {}),
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "camp.update",
    entityType: "PartyCamp",
    entityId: camp.id,
    summary: `Updated party/camp ${camp.shortName}`,
    before: existing,
    after: camp,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ camp }));
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const existing = await prisma.partyCamp.findUnique({
    where: { id },
    select: {
      id: true,
      electionId: true,
      name: true,
      shortName: true,
      isActive: true,
    },
  });
  if (!existing) {
    return withCors(
      req,
      Response.json({ error: "Party not found" }, { status: 404 }),
    );
  }

  const access = await requireElectionAccess(req, existing.electionId, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx } = access;

  const linked = await prisma.candidate.count({
    where: {
      electionId: existing.electionId,
      party: { equals: existing.name, mode: "insensitive" },
    },
  });
  if (linked > 0) {
    // Soft-disable instead of hard delete when candidates still reference it.
    const camp = await prisma.partyCamp.update({
      where: { id },
      data: { isActive: false },
    });
    await writeAudit({
      actorId: ctx.userId,
      actorUsername: ctx.session.username,
      action: "camp.deactivate",
      entityType: "PartyCamp",
      entityId: camp.id,
      summary: `Deactivated party/camp ${camp.shortName} (${linked} candidates linked)`,
      before: existing,
      after: camp,
      ip: clientIp(req.headers),
    });
    return withCors(
      req,
      Response.json({
        camp,
        deactivated: true,
        message: `Party deactivated — ${linked} candidate(s) still use this label.`,
      }),
    );
  }

  await prisma.partyCamp.delete({ where: { id } });
  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "camp.delete",
    entityType: "PartyCamp",
    entityId: existing.id,
    summary: `Deleted party/camp ${existing.shortName}`,
    before: existing,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ ok: true }));
}
