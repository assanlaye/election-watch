import { NextRequest } from "next/server";

import { writeAudit, clientIp } from "@/lib/audit";
import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);
  const { id } = await ctx.params;

  const before = await prisma.announcement.findUnique({ where: { id } });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const announcement = await prisma.announcement.update({
    where: { id },
    data: {
      approvalStatus: "approved",
      approvedAt: new Date(),
      approvedBy: auth.session.username,
    },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "announcement.approve",
    entityType: "Announcement",
    entityId: id,
    summary: `Approved announcement “${announcement.title}”`,
    before,
    after: announcement,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ announcement }));
}
