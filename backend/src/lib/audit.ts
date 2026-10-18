import type { ActorRole } from "@prisma/client";
import { prisma } from "./prisma.js";

const MAX_AUDIT_LOGS = 500;

export async function appendAuditLog(input: {
  electionId?: string | null;
  actorRole: ActorRole;
  actorName: string;
  action: string;
  details?: string;
}) {
  await prisma.auditLog.create({
    data: {
      electionId: input.electionId ?? null,
      actorRole: input.actorRole,
      actorName: input.actorName,
      action: input.action,
      details: input.details,
    },
  });

  const excess = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    skip: MAX_AUDIT_LOGS,
    select: { id: true },
  });
  if (excess.length > 0) {
    await prisma.auditLog.deleteMany({
      where: { id: { in: excess.map((e) => e.id) } },
    });
  }
}
