import { NextRequest } from "next/server";

import { requireAuth, type SessionPayload } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cacheGetOrSet } from "@/lib/ttlCache";
import type { AdminRole, Election } from "@prisma/client";

export type AssignmentDto = {
  id: string;
  unitId: string;
  unitCode: string;
  unitName: string;
  unitKind: string;
  role: string;
};

export type AuthContext = {
  session: SessionPayload;
  userId: string;
  role: AdminRole;
  assignments: AssignmentDto[];
  /**
   * Legacy flag kept for API/UI compatibility.
   * Never grants cross-unit election access — every admin is scoped
   * to their AdminAssignment unit codes only.
   */
  isUniversityAdmin: boolean;
  allowedUnitCodes: string[];
};

export async function loadAssignments(adminId: string): Promise<AssignmentDto[]> {
  return cacheGetOrSet(`assignments:${adminId}`, 60_000, async () => {
    const rows = await prisma.adminAssignment.findMany({
      where: { adminId, isActive: true, unit: { isActive: true } },
      include: { unit: true },
      orderBy: { unit: { code: "asc" } },
    });
    return rows.map((row) => ({
      id: row.id,
      unitId: row.unitId,
      unitCode: row.unit.code,
      unitName: row.unit.name,
      unitKind: row.unit.kind,
      role: row.role,
    }));
  });
}

/**
 * Platform-wide election control is disabled.
 * UTGSU and ITCA admins each only manage elections for their assigned units.
 */
export function isUniversityAdmin(
  _role: AdminRole,
  _assignments: AssignmentDto[],
): boolean {
  return false;
}

export async function requireAdminContext(
  req: NextRequest,
  roles?: AdminRole[],
): Promise<AuthContext | Response> {
  const auth = await requireAuth(req, roles);
  if (auth instanceof Response) return auth;

  const assignments = await loadAssignments(auth.userId);
  const allowedUnitCodes = [...new Set(assignments.map((a) => a.unitCode))];

  if (allowedUnitCodes.length === 0) {
    return Response.json(
      { error: "No active organization assignment" },
      { status: 403 },
    );
  }

  return {
    session: auth.session,
    userId: auth.userId,
    role: auth.session.role,
    assignments,
    isUniversityAdmin: false,
    allowedUnitCodes,
  };
}

export function electionInScope(
  election: Pick<Election, "type" | "title"> & {
    organizationUnit?: { code: string } | null;
  },
  ctx: AuthContext,
): boolean {
  const codes = new Set(ctx.allowedUnitCodes.map((c) => c.toUpperCase()));
  const type = (election.type || "").trim().toUpperCase();
  const title = (election.title || "").trim().toUpperCase();
  const unitCode = (election.organizationUnit?.code || "").trim().toUpperCase();
  if (type && codes.has(type)) return true;
  if (title && codes.has(title)) return true;
  if (unitCode && codes.has(unitCode)) return true;
  return false;
}

export async function requireElectionAccess(
  req: NextRequest,
  electionId: string | null | undefined,
  roles?: AdminRole[],
): Promise<{ ctx: AuthContext; election: Election } | Response> {
  const ctx = await requireAdminContext(req, roles);
  if (ctx instanceof Response) return ctx;

  if (!electionId) {
    return Response.json({ error: "electionId required" }, { status: 400 });
  }

  // Omit resultsSnapshotJson — access checks never need the published blob.
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      organizationUnitId: true,
      status: true,
      resultsPublishedAt: true,
      resultsSnapshotHash: true,
      registeredVoters: true,
      requiresEligibleVoters: true,
      closesAt: true,
      createdAt: true,
      updatedAt: true,
      organizationUnit: { select: { code: true } },
    },
  });
  if (!election) {
    return Response.json({ error: "Election not found" }, { status: 404 });
  }
  if (!electionInScope(election, ctx)) {
    return Response.json(
      { error: "Forbidden for this election" },
      { status: 403 },
    );
  }
  return { ctx, election: election as Election };
}

export function scopedElectionWhere(ctx: AuthContext) {
  return {
    OR: [
      { type: { in: ctx.allowedUnitCodes } },
      { title: { in: ctx.allowedUnitCodes } },
      {
        organizationUnit: {
          code: { in: ctx.allowedUnitCodes },
        },
      },
    ],
  };
}

/** Resolve election for dashboard/live within the admin's scope. */
export async function findScopedElection(
  ctx: AuthContext,
  params?: {
    electionId?: string | null;
    year?: string | null;
    type?: string | null;
    /** When true (default), prefer status=open over closed/draft. */
    preferOpen?: boolean;
  },
) {
  const lightSelect = {
    id: true,
    title: true,
    year: true,
    type: true,
    organizationUnitId: true,
    status: true,
    resultsPublishedAt: true,
    resultsSnapshotHash: true,
    registeredVoters: true,
    requiresEligibleVoters: true,
    closesAt: true,
    createdAt: true,
    updatedAt: true,
    organizationUnit: { select: { code: true } },
  } as const;

  if (params?.electionId) {
    const election = await prisma.election.findUnique({
      where: { id: params.electionId },
      select: lightSelect,
    });
    if (!election || !electionInScope(election, ctx)) return null;
    return election as Election;
  }

  const preferredType =
    params?.type?.trim() || ctx.allowedUnitCodes[0] || undefined;
  const preferOpen = params?.preferOpen !== false;

  const baseWhere = {
    AND: [
      scopedElectionWhere(ctx),
      ...(params?.year ? [{ year: params.year }] : []),
      ...(preferredType
        ? [
            {
              OR: [
                { type: preferredType },
                { title: preferredType },
                { organizationUnit: { code: preferredType } },
              ],
            },
          ]
        : []),
    ],
  };

  const orderBy = [
    { year: "desc" as const },
    { updatedAt: "desc" as const },
    { createdAt: "desc" as const },
  ];

  // Prefer races that already have a candidate slate; never surface empty shells
  // as the "current" election for unit admins.
  const withCandidates = { candidates: { some: {} } };

  if (preferOpen) {
    const open = await prisma.election.findFirst({
      where: {
        AND: [...baseWhere.AND, { status: "open" }, withCandidates],
      },
      orderBy,
      select: lightSelect,
    });
    if (open) return open as Election;
  }

  const row = await prisma.election.findFirst({
    where: { AND: [...baseWhere.AND, withCandidates] },
    orderBy,
    select: lightSelect,
  });
  if (row) return row as Election;

  // Fall back to any scoped election (including empty drafts) only when listing
  // by explicit electionId is not used — still prefer newest for manage flows.
  const any = await prisma.election.findFirst({
    where: baseWhere,
    orderBy,
    select: lightSelect,
  });
  return (any as Election | null) ?? null;
}

/** Student may cast only for UTGSU + their confirmed home association. */
export function canCastForElectionType(
  electionType: string,
  homeUnit: string | null | undefined,
): boolean {
  const type = (electionType || "").toUpperCase();
  if (type === "UTGSU") return true;
  const home = (homeUnit || "").toUpperCase();
  if (!home) return false;
  return type === home;
}
