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
  const announcements = await prisma.announcement.findMany({
    where: electionId ? { electionId } : undefined,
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
  const auth = await requireAuth(req);
  if (auth instanceof Response) return withCors(req, auth);

  const json = await req.json().catch(() => null);
  const parsed = createSchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const autoApprove =
    auth.session.role === "chairman" && (parsed.data.autoApprove ?? true);

  const announcement = await prisma.announcement.create({
    data: {
      electionId: parsed.data.electionId,
      title: parsed.data.title,
      body: parsed.data.body,
      type: parsed.data.type,
      date: parsed.data.date ? new Date(parsed.data.date) : new Date(),
      approvalStatus: autoApprove ? "approved" : "pending",
      createdByRole:
        auth.session.role === "chairman" ? "superadmin" : "polling_officer",
      createdByUsername: auth.session.username,
      approvedAt: autoApprove ? new Date() : null,
      approvedBy: autoApprove ? auth.session.username : null,
    },
  });

  await writeAudit({
    actorId: auth.userId,
    actorUsername: auth.session.username,
    action: "announcement.create",
    entityType: "Announcement",
    entityId: announcement.id,
    summary: `Created announcement “${announcement.title}” (${announcement.approvalStatus})`,
    after: announcement,
    ip: clientIp(req.headers),
  });

  return withCors(req, Response.json({ announcement }, { status: 201 }));
}
