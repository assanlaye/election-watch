import {
  ASSOCIATION_PARTIES,
  INDEPENDENT_PARTY,
  isAssociationElection,
  isIndependentParty,
  partiesForElection,
  UTGSU_PARTIES,
  type ElectionRef,
} from "@/lib/electionRules";
import { prisma } from "@/lib/prisma";

export { INDEPENDENT_PARTY, isIndependentParty };

export type DefaultCampSeed = {
  name: string;
  shortName: string;
  motto: string;
  color: string;
};

export type PartyCampRow = {
  id: string;
  electionId: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  logoDataUrl: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Default camps created with a new election — SU gets Alliance/Coalition only. */
export function defaultCampsForElectionType(
  election: ElectionRef,
): DefaultCampSeed[] {
  if (isAssociationElection(election)) {
    return [
      {
        name: ASSOCIATION_PARTIES[0],
        shortName: "RED",
        motto: `${election.type || election.title || "Association"} Team Red`,
        color: "#d50000",
      },
      {
        name: ASSOCIATION_PARTIES[1],
        shortName: "BLUE",
        motto: `${election.type || election.title || "Association"} Team Blue`,
        color: "#1565c0",
      },
    ];
  }
  return [
    {
      name: UTGSU_PARTIES[0],
      shortName: "ALLIANCE",
      motto: "Unity and progress",
      color: "#d50000",
    },
    {
      name: UTGSU_PARTIES[1],
      shortName: "COALITION",
      motto: "Progress with purpose",
      color: "#1565c0",
    },
  ];
}

function missingDefaultCamps(
  election: ElectionRef,
  existing: { name: string; shortName: string }[],
): DefaultCampSeed[] {
  const defaults = defaultCampsForElectionType(election);
  const existingNames = new Set(
    existing.map((c) => c.name.trim().toLowerCase()),
  );
  const existingShort = new Set(
    existing.map((c) => c.shortName.trim().toLowerCase()),
  );
  return defaults.filter((camp) => {
    const nameKey = camp.name.trim().toLowerCase();
    const shortKey = camp.shortName.trim().toLowerCase();
    return !existingNames.has(nameKey) && !existingShort.has(shortKey);
  });
}

/**
 * Ensure Alliance/Coalition (or Team Red/Blue) exist, and return all camps
 * for the election in one round-trip when nothing was missing.
 */
export async function ensureAndListPartyCamps(
  electionId: string,
): Promise<PartyCampRow[]> {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: {
      id: true,
      type: true,
      title: true,
      partyCamps: { orderBy: { name: "asc" } },
    },
  });
  if (!election) return [];

  const missing = missingDefaultCamps(election, election.partyCamps);
  if (!missing.length) {
    return election.partyCamps as PartyCampRow[];
  }

  await prisma.partyCamp.createMany({
    data: missing.map((camp) => ({
      electionId,
      name: camp.name,
      shortName: camp.shortName,
      motto: camp.motto,
      color: camp.color,
      isActive: true,
    })),
  });

  return prisma.partyCamp.findMany({
    where: { electionId },
    orderBy: { name: "asc" },
  });
}

/** Back-compat: ensure defaults without requiring the returned list. */
export async function ensureDefaultPartyCamps(electionId: string) {
  await ensureAndListPartyCamps(electionId);
}

/**
 * Active camp names for an election. Fast path: one camps query.
 * Ensure+backfill only if the election has no camps yet.
 */
export async function allowedPartiesFromCamps(
  electionId: string,
  election: ElectionRef,
  _opts?: { includeIndependent?: boolean },
): Promise<string[]> {
  const camps = await activeCampsForElection(electionId, election);
  return camps.map((c) => c.name);
}

/**
 * Active camps with color. Common case = one lightweight findMany.
 * Falls back to ensure+list only when the election has zero camps.
 */
export async function activeCampsForElection(
  electionId: string,
  election: ElectionRef,
): Promise<{ name: string; color: string }[]> {
  const existing = await prisma.partyCamp.findMany({
    where: { electionId, isActive: true },
    select: { name: true, color: true },
    orderBy: { name: "asc" },
  });
  if (existing.length) {
    return existing
      .map((c) => ({ name: c.name.trim(), color: c.color }))
      .filter((c) => c.name);
  }

  const camps = await ensureAndListPartyCamps(electionId);
  const active = camps
    .filter((c) => c.isActive)
    .map((c) => ({ name: c.name.trim(), color: c.color }))
    .filter((c) => c.name);
  if (active.length) return active;
  return partiesForElection(election).map((name) => ({
    name,
    color: "#6B7280",
  }));
}

/**
 * Unique Independent name + shortName from a single camps read.
 */
export async function uniqueIndependentIdentity(
  electionId: string,
  colorHex: string,
  colorLabel?: string,
): Promise<{ name: string; shortName: string }> {
  const existing = await prisma.partyCamp.findMany({
    where: { electionId },
    select: { name: true, shortName: true },
  });
  const takenNames = new Set(
    existing.map((c) => c.name.trim().toLowerCase()),
  );
  const takenShort = new Set(
    existing.map((c) => c.shortName.trim().toLowerCase()),
  );

  const label =
    (colorLabel || "").trim() ||
    colorHex.replace(/^#/, "").slice(0, 6).toUpperCase() ||
    "IND";

  const nameCandidates = [
    INDEPENDENT_PARTY,
    `${INDEPENDENT_PARTY} · ${label}`,
    `${INDEPENDENT_PARTY} (${label})`,
  ];
  let name =
    nameCandidates.find((n) => !takenNames.has(n.toLowerCase())) ?? null;
  if (!name) {
    for (let i = 2; i < 100; i++) {
      const next = `${INDEPENDENT_PARTY} · ${label} ${i}`;
      if (!takenNames.has(next.toLowerCase())) {
        name = next;
        break;
      }
    }
  }
  name = name ?? `${INDEPENDENT_PARTY} · ${label} ${Date.now()}`;

  const base = `IND-${(colorHex.replace(/^#/, "") || "COLOR")
    .slice(0, 6)
    .toUpperCase()}`;
  let shortName = base;
  if (takenShort.has(shortName.toLowerCase())) {
    shortName = `IND-${Date.now().toString(36).toUpperCase()}`;
    for (let i = 2; i < 100; i++) {
      const next = `${base}-${i}`;
      if (!takenShort.has(next.toLowerCase())) {
        shortName = next;
        break;
      }
    }
  }

  return { name, shortName };
}
