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

import {
  candidatePhotoApiPath,
  resolveCandidatePhotoUrl,
} from "@/lib/candidatePhotos";
import {
  canonicalizePosition,
  isForeignPartyCamp,
  isPositionAllowedForElection,
} from "@/lib/electionRules";
import {
  perfAddMs,
  perfEnabled,
  perfInc,
  perfRequestLocalSql,
  perfRequestLocalTally,
} from "@/lib/perfInstrument";
import { prisma, withDb } from "@/lib/prisma";
import { cacheGetOrSet } from "@/lib/ttlCache";
import { formatYearLevel } from "@/lib/yearLevel";
import { isVotingWindowOpen } from "../../../shared/access";
import { registeredVoterCount } from "@/lib/registeredVoters";

/**
 * One-shot alias heal via updateMany (no per-row round trips).
 * Prefer canonicalizePosition() at read time — do not call this on every request.
 */
export async function normalizeStoredCandidatePositions(electionId: string) {
  const pairs: Array<[string, string]> = [
    ["Technical & Logistic Minister", "Technical & Logistics Minister"],
    ["Information & Communication Minister", "Information & Communications Minister"],
    ["Gender & Health", "Gender & Health Minister"],
  ];
  let changed = 0;
  for (const [from, to] of pairs) {
    const res = await prisma.candidate.updateMany({
      where: { electionId, position: from },
      data: { position: to },
    });
    changed += res.count;
  }
  return changed;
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
  /** stationName → candidateId → votes (campus filter source of truth). */
  votesByCandidateByStation?: Record<string, Record<string, number>>;
  electionYear?: string;
  electionType?: string;
  status?: "live" | "final";
  electionId?: string;
  resultsPublishedAt?: string | null;
  showLiveResultsToPublic?: boolean;
  resultsVisibility?: PublicResultsVisibility;
  officialResultsScope?: { publishedStations: number; totalStations: number };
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
  /** Votes cast from each home-association / polling station. */
  votesByStation?: Record<string, number>;
  year: string;
  /** Sole candidate for the seat — not shown on the vote ballot. */
  unopposed?: boolean;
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
  /** Per polling-station (home association) candidate vote counts. */
  votesByCandidateByStation: Record<string, Record<string, number>>;
  totalsByStationName: Record<string, number>;
  totalsByStationId: Record<string, number>;
  ballotCount: number;
  includedBallotIds: string[];
};

/** Full include — admin / publish paths that need PDF blobs. */
const electionInclude = {
  _count: { select: { eligibleVoters: true } },
  candidates: {
    orderBy: [{ position: "asc" as const }, { name: "asc" as const }],
  },
  announcements: { orderBy: { date: "desc" as const } },
  stations: { orderBy: { name: "asc" as const } },
  partyCamps: { orderBy: { name: "asc" as const } },
};

/**
 * Public app-data select — never load PDF/logo blobs, full manifesto text,
 * or resultsSnapshotJson (those are fetched only when a route needs them).
 */
export type PublicResultsVisibility = "withheld" | "live" | "unofficial" | "official";

export function publicResultsVisibility(election: {
  status: string;
  closesAt: Date | string | null;
  resultsPublishedAt: Date | string | null;
  showLiveResultsToPublic: boolean;
}): PublicResultsVisibility {
  if (election.status === "draft") return "withheld";
  if (election.resultsPublishedAt) return "official";
  if (!election.showLiveResultsToPublic) return "withheld";
  return isVotingWindowOpen(election.status, election.closesAt)
    ? "live"
    : "unofficial";
}

const electionSelectPublic = {
  id: true,
  title: true,
  year: true,
  type: true,
  organizationUnitId: true,
  status: true,
  resultsPublishedAt: true,
  resultsSnapshotHash: true,
  showLiveResultsToPublic: true,
  _count: { select: { eligibleVoters: true } },
  requiresEligibleVoters: true,
  closesAt: true,
  createdAt: true,
  updatedAt: true,
  candidates: {
    orderBy: [{ position: "asc" as const }, { name: "asc" as const }],
    select: {
      id: true,
      name: true,
      position: true,
      department: true,
      faculty: true,
      party: true,
      gender: true,
      independentColor: true,
      // Upload contents stay out of the public JSON projection.
      photoUrl: true,
      updatedAt: true,
      shortManifesto: true,
      manifestoPdfName: true,
      achievementsJson: true,
      yearLevel: true,
      unopposed: true,
    },
  },
  announcements: {
    where: { approvalStatus: "approved" as const },
    orderBy: { date: "desc" as const },
    select: {
      id: true,
      title: true,
      body: true,
      date: true,
      type: true,
      approvalStatus: true,
      createdByRole: true,
      createdByUsername: true,
      approvedAt: true,
      approvedBy: true,
    },
  },
  stations: {
    orderBy: { name: "asc" as const },
    select: { id: true, name: true, location: true },
  },
  partyCamps: {
    orderBy: { name: "asc" as const },
    select: {
      id: true,
      name: true,
      shortName: true,
      motto: true,
      color: true,
      flagBearerName: true,
      isActive: true,
      updatedAt: true,
    },
  },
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

type FindElectionParams = {
  electionId?: string | null;
  year?: string | null;
  /** Organization / union code (UTGSU, ITCA, …). */
  type?: string | null;
  /** Slim columns for student app-data (omit PDF/logo blobs + snapshot). */
  slim?: boolean;
  /**
   * Student-facing loads require at least one candidate (default true).
   * Admin tooling may pass false to inspect empty drafts.
   */
  requireCandidates?: boolean;
};

export async function findElectionForPublic(
  params?: FindElectionParams,
): Promise<ElectionBundle | null> {
  const election = await loadElectionForPublic(params);
  if (!election) return null;
  return {
    ...election,
    registeredVoters: await registeredVoterCount(
      election,
      election._count.eligibleVoters,
    ),
  };
}

async function loadElectionForPublic(
  params?: FindElectionParams,
): Promise<ElectionBundle | null> {
  const slim = Boolean(params?.slim);
  const requireCandidates = params?.requireCandidates !== false;
  const year = params?.year?.trim() || null;
  const type = params?.type?.trim() || null;

  const candidateGate: Prisma.ElectionWhereInput = requireCandidates
    ? { candidates: { some: {} } }
    : {};

  const whereForLookup = (): Prisma.ElectionWhereInput | undefined => {
    if (params?.electionId) return undefined;
    if (type) {
      return {
        ...(year ? { year } : {}),
        ...unionMatchClause(type),
        ...candidateGate,
      };
    }
    // Year alone is ambiguous across unions — never hardcode UTGSU.
    if (year) {
      return {
        year,
        status: { in: ["open", "closed"] },
        ...candidateGate,
      };
    }
    return { status: { in: ["open", "closed"] }, ...candidateGate };
  };

  const matchesRequestedType = (
    election: { type: string | null; title: string } | null,
  ): boolean => {
    if (!type || !election) return true;
    const want = type.toUpperCase();
    const gotType = (election.type || "").trim().toUpperCase();
    const gotTitle = (election.title || "").trim().toUpperCase();
    return gotType === want || gotTitle === want;
  };

  const pickDefault = <
    T extends {
      status: Election["status"];
      resultsPublishedAt: Date | null;
      closesAt: Date | null;
      type?: string | null;
      title?: string;
      year?: string;
    },
  >(
    recent: T[],
  ): T | null => {
    const now = Date.now();
    // Prefer the active voting window. Published elections are closed by rule.
    const votingOpen = recent.find(
      (e) => isVotingWindowOpen(e.status, e.closesAt, now),
    );
    if (votingOpen) return votingOpen;
    // Nothing open — default to the most recent UTGSU race.
    const utgsu = recent
      .filter((e) => {
        const code = (e.type || e.title || "").trim().toUpperCase();
        return code === "UTGSU";
      })
      .sort((a, b) => String(b.year ?? "").localeCompare(String(a.year ?? "")));
    if (utgsu[0]) return utgsu[0];
    return recent[0] ?? null;
  };

  const acceptsBundle = (election: ElectionBundle | null) => {
    if (!election || !matchesRequestedType(election)) return null;
    if (requireCandidates && election.candidates.length < 1) return null;
    return election;
  };

  if (slim) {
    if (params?.electionId) {
      const byId = (await prisma.election.findUnique({
        where: { id: params.electionId },
        select: electionSelectPublic,
      })) as ElectionBundle | null;
      return acceptsBundle(byId);
    }
    const where = whereForLookup()!;
    if (type) {
      const found = (await prisma.election.findFirst({
        where,
        orderBy: [{ year: "desc" }, { updatedAt: "desc" }],
        select: electionSelectPublic,
      })) as ElectionBundle | null;
      return acceptsBundle(found);
    }
    const recent = await prisma.election.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { year: "desc" }],
      take: 40,
      select: electionSelectPublic,
    });
    return pickDefault(recent) as ElectionBundle | null;
  }

  if (params?.electionId) {
    const byId = (await prisma.election.findUnique({
      where: { id: params.electionId },
      include: electionInclude,
    })) as ElectionBundle | null;
    return acceptsBundle(byId);
  }
  const where = whereForLookup()!;
  if (type) {
    const found = (await prisma.election.findFirst({
      where,
      orderBy: [{ year: "desc" }, { updatedAt: "desc" }],
      include: electionInclude,
    })) as ElectionBundle | null;
    return acceptsBundle(found);
  }
  const recent = await prisma.election.findMany({
    where,
    orderBy: [{ updatedAt: "desc" }, { year: "desc" }],
    take: 40,
    include: electionInclude,
  });
  return pickDefault(recent) as ElectionBundle | null;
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
      closesAt: { gt: now },
      candidates: { some: {} },
      OR: [
        { type: { in: codes } },
        { title: { in: codes } },
        { organizationUnit: { code: { in: codes } } },
      ],
    },
    orderBy: [{ type: "asc" }, { year: "desc" }],
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      status: true,
      closesAt: true,
      resultsPublishedAt: true,
    },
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
  const votesByCandidateByStation: Record<string, Record<string, number>> = {};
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
    const stationName = ballot.station.name;
    const stationVotes = (votesByCandidateByStation[stationName] ??= {});
    for (const candidateId of candidateIds) {
      votesByCandidate[candidateId] = (votesByCandidate[candidateId] ?? 0) + 1;
      stationVotes[candidateId] = (stationVotes[candidateId] ?? 0) + 1;
    }

    stationTaken[ballot.stationId] = taken + 1;
    totalsByStationId[ballot.stationId] =
      (totalsByStationId[ballot.stationId] ?? 0) + 1;
    totalsByStationName[stationName] =
      (totalsByStationName[stationName] ?? 0) + 1;
    includedBallotIds.push(ballot.id);
  }

  return {
    votesByCandidate,
    votesByCandidateByStation,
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
 * One round-trip: votes + per-station counts + station names.
 * Cached briefly — admin dashboard + app poll far faster than Virginia RTT.
 */
export async function aggregateLiveTallies(
  electionId: string,
  options?: {
    stationId?: string | null;
    /** Only count ballots cast at/after this instant (admin time windows). */
    since?: Date | null;
    bypassCache?: boolean;
  },
): Promise<Tallies> {
  const stationId = options?.stationId?.trim() || null;
  const since =
    options?.since instanceof Date && !Number.isNaN(options.since.getTime())
      ? options.since
      : null;
  // v3: includes per-candidate votes_by_station (campus / ITCA program filters).
  const sinceKey = since ? `since:${since.toISOString()}` : "all-time";
  const cacheKey = `tallies:v3:${electionId}:${stationId ?? "all"}:${sinceKey}`;

  const load = () =>
    withDb(async (db) => {
      const tSql0 = performance.now();
      const rows = await db.$queryRaw<
        {
          kind: string;
          candidateId: string | null;
          votes: number;
          stationId: string | null;
          stationName: string | null;
          stationBallots: number | null;
          ballotCount: number;
        }[]
      >`
        WITH scoped AS (
          SELECT b.id, b."stationId", b."selectionsJson"
          FROM "Ballot" b
          WHERE b."electionId" = ${electionId}
          ${stationId ? Prisma.sql`AND b."stationId" = ${stationId}` : Prisma.empty}
          ${since ? Prisma.sql`AND b."castAt" >= ${since}` : Prisma.empty}
        ),
        totals AS (
          SELECT COUNT(*)::int AS "ballotCount" FROM scoped
        ),
        votes AS (
          SELECT sel.value AS "candidateId", COUNT(*)::int AS votes
          FROM scoped s,
          LATERAL jsonb_each_text(s."selectionsJson"::jsonb) AS sel
          WHERE sel.value IS NOT NULL AND sel.value <> ''
          GROUP BY sel.value
        ),
        votes_by_station AS (
          SELECT
            COALESCE(ps.name, s."stationId") AS "stationName",
            sel.value AS "candidateId",
            COUNT(*)::int AS votes
          FROM scoped s
          LEFT JOIN "PollingStation" ps ON ps.id = s."stationId",
          LATERAL jsonb_each_text(s."selectionsJson"::jsonb) AS sel
          WHERE sel.value IS NOT NULL AND sel.value <> ''
          GROUP BY 1, 2
        ),
        by_station AS (
          SELECT
            s."stationId",
            COALESCE(ps.name, s."stationId") AS "stationName",
            COUNT(*)::int AS "stationBallots"
          FROM scoped s
          LEFT JOIN "PollingStation" ps ON ps.id = s."stationId"
          GROUP BY s."stationId", ps.name
        )
        SELECT
          'vote'::text AS kind,
          v."candidateId",
          v.votes,
          NULL::text AS "stationId",
          NULL::text AS "stationName",
          NULL::int AS "stationBallots",
          t."ballotCount"
        FROM votes v
        CROSS JOIN totals t
        UNION ALL
        SELECT
          'station_vote'::text,
          vs."candidateId",
          vs.votes,
          NULL::text,
          vs."stationName",
          NULL::int,
          t."ballotCount"
        FROM votes_by_station vs
        CROSS JOIN totals t
        UNION ALL
        SELECT
          'station'::text,
          NULL::text,
          0,
          bs."stationId",
          bs."stationName",
          bs."stationBallots",
          t."ballotCount"
        FROM by_station bs
        CROSS JOIN totals t
        UNION ALL
        SELECT 'empty'::text, NULL, 0, NULL, NULL, NULL, t."ballotCount"
        FROM totals t
        WHERE NOT EXISTS (SELECT 1 FROM votes)
          AND NOT EXISTS (SELECT 1 FROM by_station)
      `;
      // Explicit tally SQL counter — independent of Prisma event/extension hooks.
      if (perfEnabled()) {
        perfInc("sqlQueries");
        perfRequestLocalSql();
        perfAddMs("sql", performance.now() - tSql0);
      }

      const votesByCandidate: Record<string, number> = {};
      const votesByCandidateByStation: Record<
        string,
        Record<string, number>
      > = {};
      const totalsByStationId: Record<string, number> = {};
      const totalsByStationName: Record<string, number> = {};
      let ballotCount = 0;

      for (const row of rows) {
        ballotCount = row.ballotCount;
        if (row.kind === "vote" && row.candidateId) {
          votesByCandidate[row.candidateId] = row.votes;
        }
        if (
          row.kind === "station_vote" &&
          row.candidateId &&
          row.stationName
        ) {
          const bucket = (votesByCandidateByStation[row.stationName] ??= {});
          bucket[row.candidateId] = row.votes;
        }
        if (row.kind === "station" && row.stationId) {
          totalsByStationId[row.stationId] = row.stationBallots ?? 0;
          const name = row.stationName || row.stationId;
          totalsByStationName[name] = row.stationBallots ?? 0;
        }
      }

      return {
        votesByCandidate,
        votesByCandidateByStation,
        totalsByStationId,
        totalsByStationName,
        ballotCount,
        includedBallotIds: [],
      };
    });

  if (perfEnabled()) {
    perfInc("tallyAggregations");
    if (options?.bypassCache) perfInc("tallyBypassCache");
    perfRequestLocalTally();
  }

  if (options?.bypassCache) return load();
  return cacheGetOrSet(cacheKey, 4_000, load);
}

/** Latest release metadata (no snapshotJson / ballot-id dump). */
export async function latestRelease(electionId: string) {
  return prisma.resultsRelease.findFirst({
    where: { electionId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      electionId: true,
      createdAt: true,
      ballotCount: true,
      maxBallots: true,
      stationIdsJson: true,
      perStationCapsJson: true,
      snapshotHash: true,
    },
  });
}

/** Latest release including snapshot — only for publish/app-data fallback. */
export async function latestReleaseSnapshot(electionId: string) {
  return prisma.resultsRelease.findFirst({
    where: { electionId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      electionId: true,
      createdAt: true,
      ballotCount: true,
      snapshotJson: true,
      stationIdsJson: true,
      includedBallotIdsJson: true,
      maxBallots: true,
      perStationCapsJson: true,
      snapshotHash: true,
    },
  });
}

export function talliesFromRelease(
  ballots: (Ballot & { station: PollingStation })[],
  release: Pick<ResultsRelease, "stationIdsJson" | "includedBallotIdsJson" | "perStationCapsJson" | "maxBallots"> | null,
): Tallies {
  if (!release) {
    return {
      votesByCandidate: {},
      votesByCandidateByStation: {},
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

type SlimCandidate = Pick<
  Candidate,
  | "id"
  | "name"
  | "position"
  | "department"
  | "faculty"
  | "party"
  | "gender"
  | "independentColor"
  | "photoUrl"
  | "updatedAt"
  | "bannerImageUrl"
  | "shortManifesto"
  | "manifestoPdfName"
  | "achievementsJson"
  | "yearLevel"
  | "unopposed"
> & {
  /** Full text omitted on slim app-data; detail fetches /api/public/candidates/:id/manifesto */
  manifesto?: string | null;
  manifestoPdfDataUrl?: string | null;
};

type SlimCamp = Pick<
  PartyCamp,
  "id" | "name" | "shortName" | "motto" | "color" | "flagBearerName" | "isActive" | "updatedAt"
> & {
  logoDataUrl?: string | null;
};

type ElectionBundle = Omit<Election, "resultsSnapshotJson"> & {
  _count: { eligibleVoters: number };
  /** Set by findElectionForPublic; see registeredVoterCount. */
  registeredVoters?: number;
  /** Omitted on slim public loads; publish/admin full includes may still set it. */
  resultsSnapshotJson?: string | null;
  candidates: SlimCandidate[];
  announcements: Array<
    Pick<
      Announcement,
      | "id"
      | "title"
      | "body"
      | "date"
      | "type"
      | "approvalStatus"
      | "createdByRole"
      | "createdByUsername"
      | "approvedAt"
      | "approvedBy"
    >
  >;
  stations: Pick<PollingStation, "id" | "name" | "location">[];
  partyCamps: SlimCamp[];
};

export function projectUserAppData(
  election: ElectionBundle,
  tallies: Tallies,
  options: {
    revealVotes: boolean;
    recordedInvalidVotes?: number;
  },
): UserAppData {
  const { revealVotes } = options;
  const recordedInvalidVotes = Math.max(
    0,
    Math.floor(options?.recordedInvalidVotes ?? 0),
  );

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
      const stored = c.photoUrl?.trim() || "";
      const photo = stored && !stored.startsWith("/")
        ? candidatePhotoApiPath(c.id, c.updatedAt)
        : resolveCandidatePhotoUrl(c.name, stored);
      // Banner bytes omitted from slim select — always use the media route.
      const bannerImage = `/api/public/candidates/${c.id}/banner`;
      const hasPdf =
        Boolean(c.manifestoPdfName?.trim()) ||
        Boolean(c.manifestoPdfDataUrl?.trim());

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
        // Slim loads omit full manifesto — use short blurb; detail page fetches full text.
        manifesto: c.manifesto?.trim() || c.shortManifesto || "",
        // PDF bytes stay in DB; clients open via /api/public/candidates/:id/manifesto-pdf
        manifestoPdfDataUrl: hasPdf
          ? `/api/public/candidates/${c.id}/manifesto-pdf`
          : undefined,
        manifestoPdfName: c.manifestoPdfName ?? undefined,
        shortManifesto: c.shortManifesto,
        achievements,
        votes: revealVotes ? (tallies.votesByCandidate[c.id] ?? 0) : 0,
        // Always include an object when revealing votes so clients can filter
        // by campus station (SITC, SBPA, …). Omitting the key breaks Results.
        votesByStation: revealVotes
          ? Object.fromEntries(
              Object.entries(tallies.votesByCandidateByStation || {}).map(
                ([station, byCandidate]) => [
                  station,
                  byCandidate[c.id] ?? 0,
                ],
              ).filter(([, n]) => (n as number) > 0),
            )
          : {},
        year: formatYearLevel(c.yearLevel),
        unopposed: Boolean(c.unopposed),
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
  const votingOpen = isVotingWindowOpen(election.status, election.closesAt);

  return {
    electionId: election.id,
    electionYear: election.year,
    electionType: election.type || election.title,
    status: votingOpen ? "live" : "final",
    resultsPublishedAt: election.resultsPublishedAt?.toISOString() ?? null,
    showLiveResultsToPublic: election.showLiveResultsToPublic,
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
    partyCamps: election.partyCamps
      .filter((c) => !isForeignPartyCamp(election, c.name))
      .map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.shortName,
        motto: c.motto,
        color: c.color,
        flagBearerName: c.flagBearerName,
        // Always use the media route — never inline logo bytes in app-data.
        // Versioned so a new upload replaces a cached (or blank) logo.
        logoDataUrl: `/api/public/camps/${c.id}/logo?v=${c.updatedAt.getTime()}`,
        isActive: c.isActive,
      })),
    recordedTotalVotes: revealVotes ? tallies.ballotCount : 0,
    recordedInvalidVotes: revealVotes ? recordedInvalidVotes : 0,
    registeredVoters: election.registeredVoters ?? election._count.eligibleVoters,
    approvedStationVoteTotalsByName: revealVotes
      ? tallies.totalsByStationName
      : {},
    // Root map so clients can rebuild candidate.votesByStation if needed.
    votesByCandidateByStation: revealVotes
      ? tallies.votesByCandidateByStation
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

