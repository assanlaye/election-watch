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

const HEAVY_AUDIT_KEYS = new Set([
  "photoUrl",
  "bannerImageUrl",
  "bannerImage",
  "manifestoPdfDataUrl",
  "logoDataUrl",
  "photo",
]);

/** Drop base64 blobs so audit rows stay small and inserts don't 500. */
export function sanitizeAuditPayload(value: unknown): unknown {
  if (value == null) return value;
  if (Array.isArray(value)) return value.map(sanitizeAuditPayload);
  if (typeof value !== "object") return value;

  const out: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (HEAVY_AUDIT_KEYS.has(key)) {
      out[key] = raw == null || raw === "" ? raw : "[omitted]";
      continue;
    }
    if (typeof raw === "string" && raw.startsWith("data:") && raw.length > 500) {
      out[key] = "[omitted-data-url]";
      continue;
    }
    out[key] = sanitizeAuditPayload(raw);
  }
  return out;
}

export async function writeAudit(input: AuditInput) {
  const unitCode = input.unitCode?.trim() || null;
  try {
    return await prisma.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        actorUsername: input.actorUsername ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        beforeJson:
          input.before == null
            ? null
            : JSON.stringify(sanitizeAuditPayload(input.before)),
        afterJson:
          input.after == null
            ? null
            : JSON.stringify(sanitizeAuditPayload(input.after)),
        ip: input.ip ?? null,
        unitCode,
      },
    });
  } catch (err) {
    // Never fail the primary mutation because audit logging broke (e.g. stale actor FK).
    console.error("writeAudit failed:", err);
    if (input.actorId) {
      try {
        return await prisma.auditLog.create({
          data: {
            actorId: null,
            actorUsername: input.actorUsername ?? null,
            action: input.action,
            entityType: input.entityType,
            entityId: input.entityId ?? null,
            summary: input.summary,
            beforeJson:
              input.before == null
                ? null
                : JSON.stringify(sanitizeAuditPayload(input.before)),
            afterJson:
              input.after == null
                ? null
                : JSON.stringify(sanitizeAuditPayload(input.after)),
            ip: input.ip ?? null,
            unitCode,
          },
        });
      } catch (retryErr) {
        console.error("writeAudit retry failed:", retryErr);
      }
    }
    return null;
  }
}

export function clientIp(headers: Headers) {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    null
  );
}

type ScopedAuditOptions = {
  /**
   * Full legacy entity-id dump + afterJson contains scans.
   * Needed for the Audit Logs page; too slow for dashboard (7+ round trips
   * to remote Postgres + JSON table scans).
   */
  includeLegacyEntityScope?: boolean;
};

/**
 * Restrict audit rows to the admin's organization(s).
 * Fast path: unitCode + unit admins. Full path also matches legacy entity rows.
 */
export async function scopedAuditLogWhere(
  ctx: AuthContext,
  options?: ScopedAuditOptions,
): Promise<Prisma.AuditLogWhereInput> {
  const codes = ctx.allowedUnitCodes;
  if (!codes.length) {
    return { id: "__none__" };
  }

  const includeLegacy = options?.includeLegacyEntityScope !== false;

  const assignments = await prisma.adminAssignment.findMany({
    where: {
      isActive: true,
      unit: { code: { in: codes, mode: "insensitive" } },
    },
    select: { adminId: true },
  });
  const adminIds = [...new Set(assignments.map((a) => a.adminId))];

  const or: Prisma.AuditLogWhereInput[] = [
    { unitCode: { in: codes, mode: "insensitive" } },
  ];
  if (adminIds.length) {
    or.push({ actorId: { in: adminIds } });
  }

  if (!includeLegacy) {
    return { OR: or };
  }

  const elections = await prisma.election.findMany({
    where: scopedElectionWhere(ctx),
    select: { id: true },
  });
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
