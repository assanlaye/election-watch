import type { AuthContext } from "@/lib/orgAccess";
import { scopedElectionWhere } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

type AuditInput = {
  actorId?: string | null;
  actorUsername?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  /** Organization / union code (UTGSU, ITCA, …). */
  unitCode?: string | null;
};

export async function writeAudit(input: AuditInput) {
  const unitCode = input.unitCode?.trim() || null;
  return prisma.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      actorUsername: input.actorUsername ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      beforeJson: input.before == null ? null : JSON.stringify(input.before),
      afterJson: input.after == null ? null : JSON.stringify(input.after),
      ip: input.ip ?? null,
      unitCode,
    },
  });
}

export function clientIp(headers: Headers) {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    null
  );
}

/**
 * Restrict audit rows to the admin's organization(s).
 * New rows use unitCode; legacy rows fall back to actor assignment + entity scope.
 */
export async function scopedAuditLogWhere(
  ctx: AuthContext,
): Promise<Prisma.AuditLogWhereInput> {
  const codes = ctx.allowedUnitCodes;
  if (!codes.length) {
    return { id: "__none__" };
  }

  const [assignments, elections] = await Promise.all([
    prisma.adminAssignment.findMany({
      where: {
        isActive: true,
        unit: { code: { in: codes, mode: "insensitive" } },
      },
      select: { adminId: true },
    }),
    prisma.election.findMany({
      where: scopedElectionWhere(ctx),
      select: { id: true },
    }),
  ]);

  const adminIds = [...new Set(assignments.map((a) => a.adminId))];
  const electionIds = elections.map((e) => e.id);

  const [candidates, announcements, stations, camps, releases] =
    electionIds.length > 0
      ? await Promise.all([
          prisma.candidate.findMany({
            where: { electionId: { in: electionIds } },
            select: { id: true },
          }),
          prisma.announcement.findMany({
            where: { electionId: { in: electionIds } },
            select: { id: true },
          }),
          prisma.pollingStation.findMany({
            where: { electionId: { in: electionIds } },
            select: { id: true },
          }),
          prisma.partyCamp.findMany({
            where: { electionId: { in: electionIds } },
            select: { id: true },
          }),
          prisma.resultsRelease.findMany({
            where: { electionId: { in: electionIds } },
            select: { id: true },
          }),
        ])
      : [[], [], [], [], []];

  const or: Prisma.AuditLogWhereInput[] = [
    { unitCode: { in: codes, mode: "insensitive" } },
  ];

  if (adminIds.length) {
    or.push({ actorId: { in: adminIds } });
  }
  if (electionIds.length) {
    or.push({ entityType: "Election", entityId: { in: electionIds } });
    // Legacy ballot.cast rows stored electionId inside afterJson.
    or.push({
      AND: [
        { entityType: "Ballot" },
        {
          OR: electionIds.map((id) => ({
            afterJson: { contains: `"electionId":"${id}"` },
          })),
        },
      ],
    });
  }
  if (candidates.length) {
    or.push({
      entityType: "Candidate",
      entityId: { in: candidates.map((c) => c.id) },
    });
  }
  if (announcements.length) {
    or.push({
      entityType: "Announcement",
      entityId: { in: announcements.map((a) => a.id) },
    });
  }
  if (stations.length) {
    or.push({
      entityType: "PollingStation",
      entityId: { in: stations.map((s) => s.id) },
    });
  }
  if (camps.length) {
    or.push({
      entityType: "PartyCamp",
      entityId: { in: camps.map((c) => c.id) },
    });
  }
  if (releases.length) {
    or.push({
      entityType: "ResultsRelease",
      entityId: { in: releases.map((r) => r.id) },
    });
  }

  return { OR: or };
}
