import { NextRequest } from "next/server";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { requireElectionAccess } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { queueAnnouncementPush } from "@/lib/push";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function PATCH(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;

  const before = await prisma.announcement.findUnique({ where: { id } });
  if (!before) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }

  const access = await requireElectionAccess(req, before.electionId, [
    "chairman",
    "unit_admin",
  ]);
  if (access instanceof Response) return withCors(req, access);
  const { ctx, election } = access;

  const wasApproved = before.approvalStatus === "approved";

  const announcement = await prisma.announcement.update({
    where: { id },
    data: {
      approvalStatus: "approved",
      approvedAt: new Date(),
      approvedBy: ctx.session.username,
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "announcement.approve",
    entityType: "Announcement",
    entityId: id,
    summary: `Approved announcement “${announcement.title}”`,
    before,
    after: announcement,
    ip: clientIp(req.headers),
  });

  if (!wasApproved) {
    queueAnnouncementPush({
      electionType: election.type || election.title,
      electionId: election.id,
      announcementId: announcement.id,
      title: announcement.title,
      body: announcement.body,
    });
  }

  return withCors(req, Response.json({ announcement }));
}
