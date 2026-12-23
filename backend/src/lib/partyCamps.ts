import { Prisma } from "@prisma/client";

import {
  INDEPENDENT_PARTY,
  isEcomansaElection,
  isForeignPartyCamp,
  isIndependentParty,
  isUtgsuElection,
  partiesForElection,
  UTGSU_PARTIES,
  type ElectionRef,
} from "@/lib/electionRules";
import { prisma } from "@/lib/prisma";

export { INDEPENDENT_PARTY, isIndependentParty, isForeignPartyCamp };

export type DefaultCampSeed = {
  name: string;
  shortName: string;
  motto: string;
  color: string;
};

const CAMP_META: Record<
  string,
  { shortName: string; color: string; motto?: string }
> = {
  Alliance: {
    shortName: "ALLIANCE",
    color: "#d50000",
    motto: "Unity and progress",
  },
  Coalition: {
    shortName: "COALITION",
    color: "#1565c0",
    motto: "Progress with purpose",
  },
  "Team Red": { shortName: "RED", color: "#d50000" },
  "Team Blue": { shortName: "BLUE", color: "#1565c0" },
  "Team Competences": { shortName: "COMPETENCES", color: "#d50000" },
  "Team Salvation": { shortName: "SALVATION", color: "#6a1b9a" },
  "Team Dynamic": { shortName: "DYNAMIC", color: "#d50000" },
  "Innovation and Excellence": {
    shortName: "IE",
    color: "#1565c0",
  },
};

/**
 * Default camps for a new election.
 * UTGSU → Alliance/Coalition. ITCA → Team Dynamic / Innovation and Excellence.
 * ECOMANSA → Team Competences / Team Salvation. Others → Team Red / Team Blue.
 */
export function defaultCampsForElectionType(
  election: ElectionRef,
): DefaultCampSeed[] {
  if (isUtgsuElection(election)) {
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

  const union = (election.type || election.title || "Association").trim();
  return partiesForElection(election).map((name) => {
    const meta = CAMP_META[name];
    return {
      name,
      shortName: meta?.shortName ?? name.slice(0, 8).toUpperCase(),
      motto: meta?.motto ?? `${union} ${name}`,
      color: meta?.color ?? "#64748B",
    };
  });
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

/** Camp columns for admin lists — never include logoDataUrl (base64). */
const campListSelect = {
  id: true,
  electionId: true,
  name: true,
  shortName: true,
  motto: true,
  color: true,
  flagBearerName: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export type PartyCampListRow = {
  id: string;
  electionId: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  /** Media route — bytes stay in DB. */
  logoDataUrl: string | null;
};

/**
 * Ensure the correct default camps exist for this election family, purge any
 * cross-family camps (Alliance on SoSHSA, etc.), and return camps without logos.
 */
export async function ensureAndListPartyCamps(
  electionId: string,
): Promise<PartyCampListRow[]> {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: {
      id: true,
      type: true,
      title: true,
      status: true,
      partyCamps: {
        orderBy: { name: "asc" },
        select: campListSelect,
      },
    },
  });
  if (!election) return [];

  const foreignIds = election.partyCamps
    .filter((c) => isForeignPartyCamp(election, c.name))
    .map((c) => c.id);
  if (foreignIds.length) {
    await prisma.partyCamp.deleteMany({ where: { id: { in: foreignIds } } });
  }

  const kept = election.partyCamps.filter(
    (c) => !isForeignPartyCamp(election, c.name),
  );
  // ECOMANSA's defaults changed, so an election that already started keeps the
  // parties it was held with.
  const keepsOwnCamps =
    isEcomansaElection(election) && election.status !== "draft" && kept.length > 0;
  const missing = keepsOwnCamps ? [] : missingDefaultCamps(election, kept);
  const rows = missing.length
    ? await (async () => {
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
          select: campListSelect,
        });
      })()
    : kept;

  const visible = rows.filter((c) => !isForeignPartyCamp(election, c.name));
  const ids = visible.map((c) => c.id);
  const withLogo =
    ids.length === 0
      ? []
      : await prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "PartyCamp"
          WHERE id IN (${Prisma.join(ids)})
            AND "logoDataUrl" IS NOT NULL
            AND length("logoDataUrl") > 0
        `;
  const logoIds = new Set(withLogo.map((r) => r.id));

  return visible.map((c) => ({
    ...c,
    // Only expose the media route when a logo is actually stored.
    // Otherwise the admin UI falls back to bundled party profiles.
    logoDataUrl: logoIds.has(c.id) ? `/api/public/camps/${c.id}/logo` : null,
  }));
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
    const scoped = existing
      .filter((c) => !isForeignPartyCamp(election, c.name))
      .map((c) => ({ name: c.name.trim(), color: c.color }))
      .filter((c) => c.name);
    if (scoped.length) return scoped;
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
