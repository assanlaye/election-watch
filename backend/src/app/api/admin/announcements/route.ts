import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  requireAdminContext,
  requireElectionAccess,
  scopedElectionWhere,
} from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { queueAnnouncementPush } from "@/lib/push";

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

  const announcements = await prisma.announcement.findMany({
    where: electionId
      ? { electionId }
      : { election: scopedElectionWhere(ctx) },
    orderBy: { date: "desc" },
  });
  return withCors(req, Response.json({ announcements }));
}

const createSchema = z.object({
  electionId: z.string().min(1),
  title: z.string().min(1),
  body: z.string().min(1),
  type: z.enum(["info", "urgent", "result"]).default("info"),
  date: z.string().datetime().optional(),
  autoApprove: z.boolean().optional(),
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

  const autoApprove =
    (ctx.role === "chairman" || ctx.role === "unit_admin") &&
    (parsed.data.autoApprove ?? true);

  const announcement = await prisma.announcement.create({
    data: {
      electionId: parsed.data.electionId,
      title: parsed.data.title,
      body: parsed.data.body,
      type: parsed.data.type,
      date: parsed.data.date ? new Date(parsed.data.date) : new Date(),
      approvalStatus: autoApprove ? "approved" : "pending",
      createdByRole:
        ctx.role === "chairman" ? "superadmin" : "polling_officer",
      createdByUsername: ctx.session.username,
      approvedAt: autoApprove ? new Date() : null,
      approvedBy: autoApprove ? ctx.session.username : null,
    },
  });

  await writeAudit({
    actorId: ctx.userId,
    actorUsername: ctx.session.username,
    action: "announcement.create",
    entityType: "Announcement",
    entityId: announcement.id,
    summary: `Created announcement “${announcement.title}” (${announcement.approvalStatus})`,
    after: announcement,
    unitCode: election.type || election.title,
    ip: clientIp(req.headers),
  });

  if (announcement.approvalStatus === "approved") {
    queueAnnouncementPush({
      electionType: election.type || election.title,
      electionId: election.id,
      announcementId: announcement.id,
      title: announcement.title,
      body: announcement.body,
    });
  }

  return withCors(req, Response.json({ announcement }, { status: 201 }));
}
