import { createHash } from "crypto";

import type {
  Announcement,
  Ballot,
  Candidate,
  Election,
  PartyCamp,
  PollingStation,
  ResultsRelease,
} from "@prisma/client";

import { resolveCandidatePhotoUrl } from "@/lib/candidatePhotos";
import { prisma } from "@/lib/prisma";
import { formatYearLevel } from "@/lib/yearLevel";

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

export async function findElectionForPublic(params?: {
  electionId?: string | null;
  year?: string | null;
  /** Organization / union code (UTGSU, ITCA, …). */
  type?: string | null;
}) {
  const typeFilter = params?.type?.trim()
    ? {
        OR: [
          { type: params.type.trim() },
          { title: params.type.trim() },
          { organizationUnit: { code: params.type.trim() } },
        ],
      }
    : null;

  if (params?.electionId) {
    return prisma.election.findUnique({
      where: { id: params.electionId },
      include: electionInclude,
    });
  }

  if (params?.year || typeFilter) {
    // Year-only (no type): prefer UTGSU for backward compatibility.
    const where = {
      ...(params?.year ? { year: params.year } : {}),
      ...(typeFilter
        ? typeFilter
        : params?.year
          ? { OR: [{ type: "UTGSU" }, { title: "UTGSU" }] }
          : {}),
    };
    const match = await prisma.election.findFirst({
      where,
      orderBy: [{ updatedAt: "desc" }],
      include: electionInclude,
    });
    if (match) return match;
    // Fallback if no UTGSU row for that year.
    if (params?.year && !typeFilter) {
      return prisma.election.findFirst({
        where: { year: params.year },
        orderBy: [{ updatedAt: "desc" }],
        include: electionInclude,
      });
    }
    return match;
  }

  // Prefer an election students can vote in right now (UTGSU first).
  const now = new Date();
  const votingOpen = await prisma.election.findFirst({
    where: {
      status: "open",
      resultsPublishedAt: null,
      closesAt: { gt: now },
      OR: [{ type: "UTGSU" }, { title: "UTGSU" }],
    },
    orderBy: [{ updatedAt: "desc" }, { year: "desc" }],
    include: electionInclude,
  });
  if (votingOpen) return votingOpen;

  const open = await prisma.election.findFirst({
    where: { status: "open" },
    orderBy: { updatedAt: "desc" },
    include: electionInclude,
  });
  if (open) return open;

  return prisma.election.findFirst({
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

  const candidates: PublicCandidate[] = election.candidates.map((c) => {
    let achievements: unknown[] = [];
    try {
      achievements = JSON.parse(c.achievementsJson || "[]");
    } catch {
      achievements = [];
    }
    return {
      id: c.id,
      name: c.name,
      position: c.position,
      department: c.department,
      faculty: c.faculty,
      party: c.party,
      gender: c.gender || undefined,
      independentColor: c.independentColor ?? undefined,
      photo: resolveCandidatePhotoUrl(c.name, c.photoUrl),
      bannerImage: c.bannerImageUrl ?? undefined,
      manifesto: c.manifesto,
      manifestoPdfDataUrl: c.manifestoPdfDataUrl ?? undefined,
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
      logoDataUrl: c.logoDataUrl ?? undefined,
      isActive: c.isActive,
    })),
    recordedTotalVotes: revealVotes ? tallies.ballotCount : 0,
    recordedInvalidVotes: 0,
    registeredVoters: election.registeredVoters,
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

