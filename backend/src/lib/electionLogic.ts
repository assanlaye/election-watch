import { createHash } from "crypto";

import {
  Prisma,
  type Announcement,
  type Ballot,
  type Candidate,
  type Election,
  type PartyCamp,
  type PollingStation,
  type ResultsRelease,
} from "@prisma/client";

import { resolveCandidatePhotoUrl } from "@/lib/candidatePhotos";
import {
  canonicalizePosition,
  isPositionAllowedForElection,
} from "@/lib/electionRules";
import { prisma, withDb } from "@/lib/prisma";
import { formatYearLevel } from "@/lib/yearLevel";

/** Fix common seat-name typos in DB so ballot + catalog stay aligned. */
export async function normalizeStoredCandidatePositions(electionId: string) {
  const rows = await prisma.candidate.findMany({
    where: { electionId },
    select: { id: true, position: true },
  });
  const updates = rows
    .map((r) => ({
      id: r.id,
      from: r.position,
      next: canonicalizePosition(r.position),
    }))
    .filter((r) => r.from !== r.next);
  for (const u of updates) {
    await prisma.candidate.update({
      where: { id: u.id },
      data: { position: u.next },
    });
  }
  return updates.length;
}

export type UserAppData = {
  candidates: PublicCandidate[];
  positions: string[];
  announcements: PublicAnnouncement[];
  pollingStations: { id: string; name: string; location: string }[];
  partyCamps: PublicCamp[];
  recordedTotalVotes: number;
  recordedInvalidVotes: number;
  registeredVoters: number;
  approvedStationVoteTotalsByName: Record<string, number>;
  electionYear?: string;
  status?: "live" | "final";
  electionId?: string;
  resultsPublishedAt?: string | null;
  /** When online voting ends (ISO). Null if unset. */
  closesAt?: string | null;
  /** Whether students can cast ballots right now. */
  votingOpen?: boolean;
};

type PublicCandidate = {
  id: string;
  name: string;
  position: string;
  department: string;
  faculty: string;
  party: string;
  gender?: string;
  independentColor?: string;
  photo: string;
  bannerImage?: string;
  manifesto: string;
  manifestoPdfDataUrl?: string;
  manifestoPdfName?: string;
  shortManifesto: string;
  achievements?: unknown[];
  votes: number;
  year: string;
};

type PublicAnnouncement = {
  id: string;
  title: string;
  body: string;
  date: string;
  type: "info" | "urgent" | "result";
  approvalStatus?: "approved" | "pending" | "rejected";
  createdByRole?: string;
  createdByUsername?: string;
  approvedAt?: string;
  approvedBy?: string;
};

type PublicCamp = {
  id: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  flagBearerName: string;
  logoDataUrl?: string;
  isActive: boolean;
};

export type Tallies = {
  votesByCandidate: Record<string, number>;
  totalsByStationName: Record<string, number>;
  totalsByStationId: Record<string, number>;
  ballotCount: number;
  includedBallotIds: string[];
};

const electionInclude = {
  candidates: { orderBy: [{ position: "asc" as const }, { name: "asc" as const }] },
  announcements: { orderBy: { date: "desc" as const } },
  stations: { orderBy: { name: "asc" as const } },
  partyCamps: { orderBy: { name: "asc" as const } },
};

/** Match one union only — type, title, or org code (case-insensitive). */
function unionMatchClause(code: string) {
  const c = code.trim();
  return {
    OR: [
      { type: { equals: c, mode: "insensitive" as const } },
      { title: { equals: c, mode: "insensitive" as const } },
      {
        organizationUnit: {
          code: { equals: c, mode: "insensitive" as const },
        },
      },
    ],
  };
}

export async function findElectionForPublic(params?: {
  electionId?: string | null;
  year?: string | null;
  /** Organization / union code (UTGSU, ITCA, …). */
  type?: string | null;
}) {
  if (params?.electionId) {
    return prisma.election.findUnique({
      where: { id: params.electionId },
      include: electionInclude,
    });
  }

  const year = params?.year?.trim() || null;
  const type = params?.type?.trim() || null;

  // Typed lookup: never return another union's election for the same year.
  if (type) {
    return prisma.election.findFirst({
      where: {
        ...(year ? { year } : {}),
        ...unionMatchClause(type),
      },
      orderBy: [{ year: "desc" }, { updatedAt: "desc" }],
      include: electionInclude,
    });
  }

  // Year-only: UTGSU only — do not fall back to ITCA/other unions.
  if (year) {
    return prisma.election.findFirst({
      where: { year, ...unionMatchClause("UTGSU") },
      orderBy: [{ updatedAt: "desc" }],
      include: electionInclude,
    });
  }

  // Default (no params): prefer any currently open race, then latest closed.
  const now = new Date();
  const votingOpen = await prisma.election.findFirst({
    where: {
      status: "open",
      resultsPublishedAt: null,
      closesAt: { gt: now },
    },
    orderBy: [{ updatedAt: "desc" }, { year: "desc" }],
    include: electionInclude,
  });
  if (votingOpen) return votingOpen;

  const anyOpen = await prisma.election.findFirst({
    where: { status: "open" },
    orderBy: [{ updatedAt: "desc" }, { year: "desc" }],
    include: electionInclude,
  });
  if (anyOpen) return anyOpen;

  return prisma.election.findFirst({
    where: { status: { in: ["open", "closed"] } },
    orderBy: [{ year: "desc" }, { updatedAt: "desc" }],
    include: electionInclude,
  });
}

/** Open elections a voter may cast in: UTGSU + optional home association. */
export async function findEligibleOpenElections(homeUnit?: string | null) {
  const now = new Date();
  const codes = ["UTGSU"];
  const home = homeUnit?.trim();
  if (home && home.toUpperCase() !== "UTGSU") codes.push(home);

  return prisma.election.findMany({
    where: {
      status: "open",
      OR: [
        { type: { in: codes } },
        { title: { in: codes } },
        { organizationUnit: { code: { in: codes } } },
      ],
      AND: [
        {
          OR: [{ closesAt: null }, { closesAt: { gt: now } }],
        },
      ],
    },
    orderBy: [{ type: "asc" }, { year: "desc" }],
    include: electionInclude,
  });
}

function parseSelections(json: string): Record<string, string> {
  try {
    const parsed = JSON.parse(json) as Record<string, string>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Aggregate ballots chronologically with optional station filter + caps. */
export function tallyBallots(
  ballots: (Ballot & { station: PollingStation })[],
  options?: {
    stationIds?: string[] | null;
    maxBallots?: number | null;
    perStationCaps?: Record<string, number> | null;
  },
): Tallies {
  const stationFilter = options?.stationIds?.length
    ? new Set(options.stationIds)
    : null;
  const perCaps = options?.perStationCaps ?? {};
  const stationTaken: Record<string, number> = {};
  const votesByCandidate: Record<string, number> = {};
  const totalsByStationName: Record<string, number> = {};
  const totalsByStationId: Record<string, number> = {};
  const includedBallotIds: string[] = [];

  const sorted = [...ballots].sort(
    (a, b) => a.castAt.getTime() - b.castAt.getTime(),
  );

  for (const ballot of sorted) {
    if (stationFilter && !stationFilter.has(ballot.stationId)) continue;

    const taken = stationTaken[ballot.stationId] ?? 0;
    const cap = perCaps[ballot.stationId];
    if (typeof cap === "number" && taken >= cap) continue;
    if (
      typeof options?.maxBallots === "number" &&
      includedBallotIds.length >= options.maxBallots
    ) {
      break;
    }

    const selections = parseSelections(ballot.selectionsJson);
    const candidateIds = [...new Set(Object.values(selections).filter(Boolean))];
    for (const candidateId of candidateIds) {
      votesByCandidate[candidateId] = (votesByCandidate[candidateId] ?? 0) + 1;
    }

    stationTaken[ballot.stationId] = taken + 1;
    totalsByStationId[ballot.stationId] =
      (totalsByStationId[ballot.stationId] ?? 0) + 1;
    totalsByStationName[ballot.station.name] =
      (totalsByStationName[ballot.station.name] ?? 0) + 1;
    includedBallotIds.push(ballot.id);
  }

  return {
    votesByCandidate,
    totalsByStationName,
    totalsByStationId,
    ballotCount: includedBallotIds.length,
    includedBallotIds,
  };
}

export async function loadBallots(electionId: string) {
  return prisma.ballot.findMany({
    where: { electionId },
    include: { station: true },
    orderBy: { castAt: "asc" },
  });
}

/**
 * Fast live tallies via SQL (no shipping every ballot row over the wire).
 * Prefer this for admin dashboard / live results when caps/release replay
 * are not required.
 */
export async function aggregateLiveTallies(
  electionId: string,
  options?: { stationId?: string | null },
): Promise<Tallies> {
  const stationId = options?.stationId?.trim() || null;

  // Sequential on purpose: Render free Postgres + Prisma pool choke when every
  // admin request fans out 4 parallel queries over a flaky remote socket.
  return withDb(async (db) => {
    const ballotCount = await db.ballot.count({
      where: {
        electionId,
        ...(stationId ? { stationId } : {}),
      },
    });
    const stationGroups = await db.ballot.groupBy({
      by: ["stationId"],
      where: { electionId },
      _count: { _all: true },
    });
    const voteRows = await db.$queryRaw<{ candidateId: string; votes: number }[]>`
      SELECT sel.value AS "candidateId", COUNT(*)::int AS votes
      FROM "Ballot" b,
      LATERAL jsonb_each_text(b."selectionsJson"::jsonb) AS sel
      WHERE b."electionId" = ${electionId}
      ${stationId ? Prisma.sql`AND b."stationId" = ${stationId}` : Prisma.empty}
      GROUP BY sel.value
    `;
    const stations = await db.pollingStation.findMany({
      where: { electionId },
      select: { id: true, name: true },
    });

    const nameById = Object.fromEntries(stations.map((s) => [s.id, s.name]));
    const totalsByStationId: Record<string, number> = {};
    const totalsByStationName: Record<string, number> = {};
    for (const g of stationGroups) {
      totalsByStationId[g.stationId] = g._count._all;
      const name = nameById[g.stationId] ?? g.stationId;
      totalsByStationName[name] = g._count._all;
    }

    const votesByCandidate: Record<string, number> = {};
    for (const row of voteRows) {
      if (!row.candidateId) continue;
      votesByCandidate[row.candidateId] = row.votes;
    }

    return {
      votesByCandidate,
      totalsByStationId,
      totalsByStationName,
      ballotCount,
      includedBallotIds: [],
    };
  });
}

export async function latestRelease(electionId: string) {
  return prisma.resultsRelease.findFirst({
    where: { electionId },
    orderBy: { createdAt: "desc" },
  });
}

export function talliesFromRelease(
  ballots: (Ballot & { station: PollingStation })[],
  release: ResultsRelease | null,
): Tallies {
  if (!release) {
    return {
      votesByCandidate: {},
      totalsByStationName: {},
      totalsByStationId: {},
      ballotCount: 0,
      includedBallotIds: [],
    };
  }

  let stationIds: string[] = [];
  let perStationCaps: Record<string, number> = {};
  let includedIds: string[] = [];
  try {
    stationIds = JSON.parse(release.stationIdsJson || "[]");
  } catch {
    stationIds = [];
  }
  try {
    perStationCaps = JSON.parse(release.perStationCapsJson || "{}");
  } catch {
    perStationCaps = {};
  }
  try {
    includedIds = JSON.parse(release.includedBallotIdsJson || "[]");
  } catch {
    includedIds = [];
  }

  if (includedIds.length > 0) {
    const allow = new Set(includedIds);
    const filtered = ballots.filter((b) => allow.has(b.id));
    return tallyBallots(filtered, {
      stationIds: null,
      maxBallots: null,
      perStationCaps: null,
    });
  }

  return tallyBallots(ballots, {
    stationIds,
    maxBallots: release.maxBallots,
    perStationCaps,
  });
}

type ElectionBundle = Election & {
  candidates: Candidate[];
  announcements: Announcement[];
  stations: PollingStation[];
  partyCamps: PartyCamp[];
};

export function projectUserAppData(
  election: ElectionBundle,
  tallies: Tallies,
  options?: { published: boolean; revealVotes?: boolean },
): UserAppData {
  const published = options?.published ?? Boolean(election.resultsPublishedAt);
  const revealVotes =
    options?.revealVotes ??
    (published || election.status === "open");

  const candidates: PublicCandidate[] = election.candidates
    .filter((c) =>
      isPositionAllowedForElection(election, canonicalizePosition(c.position)),
    )
    .map((c) => {
      let achievements: unknown[] = [];
      try {
        achievements = JSON.parse(c.achievementsJson || "[]");
      } catch {
        achievements = [];
      }
      // Never embed data: URLs in app-data — they balloon the JSON to ~20MB and
      // make every Home/Vote refresh take 10s+. Serve media via public URLs.
      const resolvedPhoto = resolveCandidatePhotoUrl(c.name, c.photoUrl);
      const photo = resolvedPhoto.startsWith("data:")
        ? `/api/public/candidates/${c.id}/photo`
        : resolvedPhoto;
      const bannerRaw = c.bannerImageUrl?.trim() || "";
      const bannerImage = !bannerRaw
        ? undefined
        : bannerRaw.startsWith("data:")
          ? `/api/public/candidates/${c.id}/banner`
          : bannerRaw;

      return {
        id: c.id,
        name: c.name,
        position: canonicalizePosition(c.position),
        department: c.department,
        faculty: c.faculty,
        party: c.party,
        gender: c.gender || undefined,
        independentColor: c.independentColor ?? undefined,
        photo,
        bannerImage,
        manifesto: c.manifesto,
        // PDF bytes stay in DB; clients open via /api/public/candidates/:id/manifesto-pdf
        manifestoPdfDataUrl: c.manifestoPdfDataUrl
          ? `/api/public/candidates/${c.id}/manifesto-pdf`
          : undefined,
        manifestoPdfName: c.manifestoPdfName ?? undefined,
        shortManifesto: c.shortManifesto,
        achievements,
        votes: revealVotes ? (tallies.votesByCandidate[c.id] ?? 0) : 0,
        year: formatYearLevel(c.yearLevel),
      };
    });

  const positions = [...new Set(candidates.map((c) => c.position))];
  const announcements: PublicAnnouncement[] = election.announcements
    .filter((a) => a.approvalStatus === "approved")
    .map((a) => ({
      id: a.id,
      title: a.title,
      body: a.body,
      date: a.date.toISOString(),
      type: a.type,
      approvalStatus: a.approvalStatus,
      createdByRole: a.createdByRole ?? undefined,
      createdByUsername: a.createdByUsername ?? undefined,
      approvedAt: a.approvedAt?.toISOString(),
      approvedBy: a.approvedBy ?? undefined,
    }));

  const closesAtIso = election.closesAt?.toISOString() ?? null;
  const votingOpen =
    election.status === "open" &&
    Boolean(election.closesAt) &&
    election.closesAt!.getTime() > Date.now() &&
    !published;

  return {
    electionId: election.id,
    electionYear: election.year,
    electionType: election.type || election.title,
    status:
      election.status === "open" && !published ? "live" : "final",
    resultsPublishedAt: election.resultsPublishedAt?.toISOString() ?? null,
    closesAt: closesAtIso,
    votingOpen,
    candidates,
    positions,
    announcements,
    pollingStations: election.stations.map((s) => ({
      id: s.id,
      name: s.name,
      location: s.location,
    })),
    partyCamps: election.partyCamps.map((c) => ({
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      motto: c.motto,
      color: c.color,
      flagBearerName: c.flagBearerName,
      logoDataUrl:
        c.logoDataUrl && c.logoDataUrl.startsWith("data:")
          ? `/api/public/camps/${c.id}/logo`
          : c.logoDataUrl ?? undefined,
      isActive: c.isActive,
    })),
    recordedTotalVotes: revealVotes ? tallies.ballotCount : 0,
    recordedInvalidVotes: 0,
    registeredVoters: Math.max(
      election.registeredVoters,
      revealVotes ? tallies.ballotCount : 0,
    ),
    approvedStationVoteTotalsByName: revealVotes
      ? tallies.totalsByStationName
      : {},
  };
}

export function hashSnapshot(payload: unknown) {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

export function hashVoterKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export { ELECTION_TYPES } from "@/lib/electionTypes";

