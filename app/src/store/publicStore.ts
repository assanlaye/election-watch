import { create } from "zustand";

import { candidatePhotoFor } from "@/constants/images";
import { dummyUserAppData } from "@/data/dummy";
import { ecomansa2026Data } from "@/data/ecomansa-2026";
import { itca2026Data } from "@/data/itca-2026";
import { soshsa2026Data } from "@/data/soshsa-2026";
import type { LiveVoteTotals, UserAppData } from "@/data/types";
import { utgsu2025Data } from "@/data/utgsu-2025";
import {
  fetchPublicAppData,
  fetchPublicElections,
  type PublicElectionSummary,
} from "@/lib/api";
import {
  filterCampsForUnion,
  filterCandidatesForUnion,
} from "@/lib/electionIsolation";
import {
  filterPositionsForUnion,
  isPositionAllowedForUnion,
} from "@/lib/positions";
import {
  getCachedAppData,
  getDefaultHomeElection,
  getHomeUnit,
  setCachedAppData,
  setDefaultHomeElection,
  setLastHomeElection,
} from "@/lib/storage";

/** Snapshot key: `${type}:${year}` — unions stay isolated. */
export const ELECTION_SNAPSHOTS: Record<string, UserAppData> = {
  "UTGSU:2026": dummyUserAppData,
  "UTGSU:2025": utgsu2025Data,
  "ITCA:2026": itca2026Data,
  "ECOMANSA:2026": ecomansa2026Data,
  "SoSHSA:2026": soshsa2026Data,
  "SOSHSA:2026": soshsa2026Data,
  "2026": dummyUserAppData,
  "2025": utgsu2025Data,
};

/**
 * Offline fallback years. Association historic years are listed so ITCA 2026
 * stays selectable when the catalog request fails briefly; empty local shells
 * still lose to live API data when `/api/public/elections` succeeds.
 */
const SEED_YEARS_BY_UNION: Record<string, string[]> = {
  UTGSU: ["2026", "2025"],
  ITCA: ["2026"],
};

function mergeYearLists(...lists: string[][]): string[] {
  const set = new Set<string>();
  for (const list of lists) {
    for (const y of list) {
      if (y.trim()) set.add(y.trim());
    }
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

function yearsMapFromCatalog(
  catalog: PublicElectionSummary[],
): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const e of catalog) {
    const type = e.type.trim().toUpperCase();
    if (!type) continue;
    if (!map[type]) map[type] = [];
    if (!map[type].includes(e.year)) map[type].push(e.year);
  }
  // Merge known seed years so historic ITCA 2026 (etc.) does not vanish from
  // the year picker when the catalog omits a union momentarily.
  for (const [union, years] of Object.entries(SEED_YEARS_BY_UNION)) {
    map[union] = mergeYearLists(map[union] ?? [], years);
  }
  return map;
}

function closesAtMs(election: PublicElectionSummary): number {
  if (!election.closesAt) return Number.POSITIVE_INFINITY;
  const t = Date.parse(election.closesAt);
  return Number.isFinite(t) ? t : Number.POSITIVE_INFINITY;
}

function matchesHomeUnit(
  election: PublicElectionSummary,
  homeUnit: string,
): boolean {
  const home = homeUnit.trim().toUpperCase();
  if (!home) return false;
  const type = election.type.trim().toUpperCase();
  const title = (election.title || "").trim().toUpperCase();
  return type === home || title === home;
}

/** Open races only; fall back to status===open when votingOpen flags are absent. */
function openCatalogPool(
  catalog: PublicElectionSummary[],
): PublicElectionSummary[] {
  const votingOpen = catalog.filter((e) => e.votingOpen);
  if (votingOpen.length) return votingOpen;
  return catalog.filter((e) => e.status === "open");
}

/** Prefer soonest closesAt; ties break to newer year. */
function pickSoonestClosing(
  open: PublicElectionSummary[],
): PublicElectionSummary | null {
  if (!open.length) return null;
  return (
    [...open].sort((a, b) => {
      const byClose = closesAtMs(a) - closesAtMs(b);
      if (byClose !== 0) return byClose;
      return String(b.year).localeCompare(String(a.year));
    })[0] ?? null
  );
}

function isUtgsuCatalogEntry(election: PublicElectionSummary): boolean {
  const type = election.type.trim().toUpperCase();
  const title = (election.title || "").trim().toUpperCase();
  return type === "UTGSU" || title === "UTGSU";
}

/** Newest UTGSU year first (closed / historic fallback when nothing is open). */
function pickLatestUtgsu(
  catalog: PublicElectionSummary[],
): PublicElectionSummary | null {
  const utgsu = catalog.filter(isUtgsuCatalogEntry);
  if (!utgsu.length) return null;
  return (
    [...utgsu].sort((a, b) => {
      const byYear = String(b.year).localeCompare(String(a.year));
      if (byYear !== 0) return byYear;
      return closesAtMs(b) - closesAtMs(a);
    })[0] ?? null
  );
}

/**
 * Cold-start Home default:
 * 1) student's home association open race (soonest close if multiple years)
 * 2) else any open race with the soonest closesAt
 * 3) else most recent UTGSU election (when nothing is open)
 */
export function pickDefaultElectionForStudent(
  catalog: PublicElectionSummary[],
  homeUnit: string | null | undefined,
): { union: string; year: string } | null {
  const pool = openCatalogPool(catalog);

  const home = (homeUnit || "").trim();
  if (pool.length && home) {
    const homeOpen = pool.filter((e) => matchesHomeUnit(e, home));
    const homePick = pickSoonestClosing(homeOpen);
    if (homePick) {
      return {
        union: homePick.type.trim().toUpperCase() || home.toUpperCase(),
        year: homePick.year,
      };
    }
  }

  const soonest = pickSoonestClosing(pool);
  if (soonest) {
    return {
      union: soonest.type.trim().toUpperCase(),
      year: soonest.year,
    };
  }

  const latestUtg = pickLatestUtgsu(catalog);
  if (latestUtg) {
    return { union: "UTGSU", year: latestUtg.year };
  }

  return null;
}

type PublicStore = {
  selectedYear: string;
  selectedUnion: string;
  data: UserAppData;
  isLoading: boolean;
  source: "api" | "dummy" | "cache";
  error: string | null;
  /** ISO timestamp of the last successful API payload stored for offline use. */
  cachedAt: string | null;
  /** After first API resolve, honor the user's year/union dropdown choice. */
  hasResolvedDefaultYear: boolean;
  /** True after boot hydrate attempted (cache / empty) — gates first paint. */
  hasBootstrapped: boolean;
  /** Live years per union from the public elections catalog. */
  yearsByUnion: Record<string, string[]>;
  electionCatalog: PublicElectionSummary[];
  bootstrap: () => Promise<void>;
  setSelectedYear: (year: string) => void;
  setSelectedUnion: (union: string) => void;
  refresh: () => Promise<void>;
  /**
   * Reload tallies without the loading shell.
   * Default uses the server TTL cache. Pass `{ fresh: true }` after a vote
   * (or any path that must see the cast immediately).
   */
  refreshLive: (opts?: { fresh?: boolean }) => Promise<void>;
  applyLiveTotals: (electionId: string, totals: LiveVoteTotals) => void;
  stopLiveTotals: (electionId: string) => void;
};

export function yearsForUnion(
  union: string,
  yearsByUnion?: Record<string, string[]>,
): string[] {
  const key = union.trim().toUpperCase();
  if (yearsByUnion && Object.keys(yearsByUnion).length > 0) {
    return yearsByUnion[key] ?? [];
  }
  return SEED_YEARS_BY_UNION[key] ?? [];
}

/** @deprecated Prefer yearsForUnion(selectedUnion). */
export const AVAILABLE_ELECTION_YEARS = SEED_YEARS_BY_UNION.UTGSU ?? [
  "2026",
  "2025",
];

/** @deprecated Prefer store yearsByUnion. */
export const ELECTION_YEARS_BY_UNION = SEED_YEARS_BY_UNION;

function emptySnapshot(year: string, union: string): UserAppData {
  return {
    electionId: "",
    electionYear: year,
    electionType: union,
    status: "live",
    resultsPublishedAt: null,
    closesAt: null,
    votingOpen: false,
    candidates: [],
    positions: [],
    announcements: [],
    partyCamps: [],
    pollingStations: [],
    recordedTotalVotes: 0,
    recordedInvalidVotes: 0,
    registeredVoters: 0,
    approvedStationVoteTotalsByName: {},
  };
}

function snapshotKey(union: string, year: string) {
  return `${union}:${year}`;
}

function snapshotFor(union: string, year: string): UserAppData {
  return (
    ELECTION_SNAPSHOTS[snapshotKey(union, year)] ??
    (union === "UTGSU" ? ELECTION_SNAPSHOTS[year] : undefined) ??
    emptySnapshot(year, union)
  );
}

function sameUnion(a: string, b: string) {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

function mergeApiData(
  union: string,
  year: string,
  apiData: UserAppData,
): UserAppData {
  // Keep the API's real union/id — never re-label another election's slate.
  const apiType =
    String(apiData.electionType || "").trim().toUpperCase() ||
    union.trim().toUpperCase();
  const apiYear =
    apiData.electionYear != null && String(apiData.electionYear).trim()
      ? String(apiData.electionYear).trim()
      : year;
  const seed = snapshotFor(apiType, apiYear);
  // Never borrow UTGSU seed photos/parties for an association (or vice versa).
  const seedOk =
    String(seed.electionType || "").trim().toUpperCase() === apiType;
  const seedByName = new Map(
    seedOk ? seed.candidates.map((c) => [c.name, c] as const) : [],
  );
  // Rebuild per-candidate station votes from the root map when the API
  // omitted candidate.votesByStation (older Render deploys).
  const rootByStation = apiData.votesByCandidateByStation ?? {};
  const stationTotals = apiData.approvedStationVoteTotalsByName ?? {};
  const activeStations = Object.entries(stationTotals)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([name]) => name);
  const hydrateVotesByStation = (
    candidateId: string,
    existing: Record<string, number> | undefined,
    candidateVotes: number,
  ): Record<string, number> | undefined => {
    if (existing && Object.keys(existing).length > 0) return existing;
    const rebuilt: Record<string, number> = {};
    for (const [station, byCandidate] of Object.entries(rootByStation)) {
      const n = byCandidate?.[candidateId];
      if (typeof n === "number" && n > 0) rebuilt[station] = n;
    }
    if (Object.keys(rebuilt).length > 0) return rebuilt;
    // Sole active station: attribute this candidate's total there so ITCA
    // program / UTGSU campus filters reflect Home station vote counts.
    if (candidateVotes > 0 && activeStations.length === 1) {
      return { [activeStations[0]!]: candidateVotes };
    }
    return existing;
  };

  // Photos may fall back to seed assets — never seed/fake vote totals.
  // Strip cross-family parties so Alliance never appears on SoSHSA, etc.
  const candidates = filterCandidatesForUnion(
    apiType,
    apiData.candidates
      .filter((c) => isPositionAllowedForUnion(apiType, c.position))
      .map((c) => {
        const seedMatch = seedByName.get(c.name);
        const photo = c.photo || candidatePhotoFor(c.name) || seedMatch?.photo || "";
        const votes = typeof c.votes === "number" ? c.votes : 0;
        return {
          ...c,
          photo,
          votes,
          votesByStation: hydrateVotesByStation(c.id, c.votesByStation, votes),
        };
      }),
  );
  return {
    ...apiData,
    electionYear: apiYear,
    electionType: apiType,
    candidates,
    partyCamps: filterCampsForUnion(apiType, apiData.partyCamps ?? []),
    positions: filterPositionsForUnion(
      apiType,
      apiData.positions?.length
        ? apiData.positions
        : [...new Set(candidates.map((c) => c.position))],
    ),
  };
}

/** Require an explicit matching electionType — missing type is a reject. */
function matchesRequest(
  apiData: UserAppData,
  union: string,
  year: string,
): boolean {
  const apiYear =
    apiData.electionYear != null ? String(apiData.electionYear).trim() : "";
  const apiType =
    apiData.electionType != null
      ? String(apiData.electionType).trim().toUpperCase()
      : "";
  if (!apiType || !sameUnion(apiType, union)) return false;
  if (year && apiYear && apiYear !== year) return false;
  return true;
}

function cacheLooksValid(
  entry: { data: UserAppData; cachedAt: string } | null,
  union: string,
  year: string,
): entry is { data: UserAppData; cachedAt: string } {
  if (!entry?.data) return false;
  return matchesRequest(entry.data, union, year);
}

let refreshGeneration = 0;
let refreshAbort: AbortController | null = null;
let activeLiveElectionId: string | undefined;
/** The election on screen came from the saved copy; refresh must still pick the default. */
let defaultIsProvisional = false;

function preserveStreamTotals(next: UserAppData, current: UserAppData) {
  if (
    next.resultsVisibility !== "live" ||
    current.resultsVisibility !== "live" ||
    next.electionId !== current.electionId ||
    next.electionId !== activeLiveElectionId
  ) return next;

  const byCandidate = new Map(current.candidates.map((candidate) => [candidate.id, candidate]));
  return {
    ...next,
    recordedTotalVotes: current.recordedTotalVotes,
    approvedStationVoteTotalsByName: current.approvedStationVoteTotalsByName,
    votesByCandidateByStation: current.votesByCandidateByStation,
    candidates: next.candidates.map((candidate) => {
      const live = byCandidate.get(candidate.id);
      return live ? { ...candidate, votes: live.votes, votesByStation: live.votesByStation } : candidate;
    }),
  };
}

/** Last ETag per union/year for conditional live polls (304 short-circuit). */
const liveEtagByKey: Record<string, string> = {};

/** In-session election snapshots so a year/union switch can paint the last valid result immediately. */
const memorySnapshots = new Map<string, UserAppData>();

function rememberSnapshot(union: string, year: string, data: UserAppData) {
  if (!year || !data.electionId) return;
  if (!matchesRequest(data, union, year)) return;
  memorySnapshots.set(liveEtagKey(union, year), data);
}

function cachedSnapshotFor(union: string, year: string): UserAppData | null {
  if (!union || !year) return null;
  const cached = memorySnapshots.get(liveEtagKey(union, year));
  if (!cached || !matchesRequest(cached, union, year)) return null;
  return cached;
}

function liveEtagKey(union: string, year: string) {
  return `${union.trim().toUpperCase()}:${year || ""}`;
}

export const usePublicStore = create<PublicStore>((set, get) => ({
  // Neutral boot — never flash hardcoded UTGSU 2026 before the open race loads.
  selectedYear: "",
  selectedUnion: "",
  data: emptySnapshot("", ""),
  isLoading: true,
  source: "dummy",
  error: null,
  cachedAt: null,
  hasResolvedDefaultYear: false,
  hasBootstrapped: false,
  yearsByUnion: {},
  electionCatalog: [],

  bootstrap: async () => {
    if (get().hasBootstrapped) return;
    // Cold start always re-runs home-first / soonest-close defaulting in refresh.
    // Do not restore lastHomeElection — that hid the student's open association.
    set({
      hasBootstrapped: true,
      isLoading: true,
      hasResolvedDefaultYear: false,
    });
    void get().refresh();

    // Show the saved copy of the usual election while that request runs.
    const last = await getDefaultHomeElection();
    if (!last) return;
    const cached = await getCachedAppData(last.union, last.year);
    // The network, or a manual choice, got there first.
    if (get().hasResolvedDefaultYear) return;
    if (!cacheLooksValid(cached, last.union, last.year)) return;
    const data = mergeApiData(last.union, last.year, cached.data);
    const closed = Date.parse(data.closesAt ?? "") <= Date.now();
    defaultIsProvisional = true;
    set({
      selectedUnion: last.union,
      selectedYear: last.year,
      data: closed ? { ...data, votingOpen: false } : data,
      yearsByUnion: {
        ...SEED_YEARS_BY_UNION,
        [last.union]: mergeYearLists(
          SEED_YEARS_BY_UNION[last.union] ?? [],
          [last.year],
        ),
      },
      source: "cache",
      cachedAt: cached.cachedAt,
      hasResolvedDefaultYear: true,
    });
  },

  setSelectedYear: (year) => {
    const union = get().selectedUnion;
    const allowed = yearsForUnion(union, get().yearsByUnion);
    if (allowed.length > 0 && !allowed.includes(year)) return;
    // Never flash seed/dummy vote totals while the API loads — that caused
    // results to appear briefly then drop to zero when the real payload arrived.
    const cached = cachedSnapshotFor(union, year);
    defaultIsProvisional = false;
    set({
      selectedYear: year,
      data: cached ?? emptySnapshot(year, union),
      source: "cache",
      cachedAt: null,
      isLoading: allowed.length > 0 && !cached,
      error: null,
      hasResolvedDefaultYear: true,
    });
    if (cached) {
      void get().refresh();
      return;
    }
    if (allowed.length > 0) void get().refresh();
  },

  setSelectedUnion: (union) => {
    const catalog = get().electionCatalog;
    const allowed = yearsForUnion(union, get().yearsByUnion);
    const currentYear = get().selectedYear;
    const openYear = catalog.find(
      (e) =>
        e.votingOpen &&
        e.type.trim().toUpperCase() === union.trim().toUpperCase(),
    )?.year;
    const year =
      (currentYear && allowed.includes(currentYear) ? currentYear : null) ??
      openYear ??
      allowed[0] ??
      "";
    const cached = year ? cachedSnapshotFor(union, year) : null;
    defaultIsProvisional = false;
    set({
      selectedUnion: union,
      selectedYear: year,
      data: cached ?? emptySnapshot(year || "", union),
      source: "cache",
      cachedAt: null,
      // Always hit the API — catalog may be empty until /elections is deployed,
      // but type-only app-data can still resolve the open race.
      isLoading: !cached,
      error: null,
      hasResolvedDefaultYear: true,
    });
    void get().refresh();
  },

  refresh: async () => {
    const generation = ++refreshGeneration;
    refreshAbort?.abort();
    refreshAbort = new AbortController();
    const { signal } = refreshAbort;

    set({ isLoading: true, error: null });

    let catalog = get().electionCatalog;
    let yearsByUnion = get().yearsByUnion;
    try {
      const res = await fetchPublicElections(signal);
      if (generation !== refreshGeneration) return;
      catalog = res.elections;
      yearsByUnion = yearsMapFromCatalog(catalog);
    } catch {
      // Keep prior / seed years when catalog is unreachable (offline).
      if (generation !== refreshGeneration) return;
    }

    let requestUnion = get().selectedUnion;
    let requestYear = get().selectedYear;
    let resolvedDefault = get().hasResolvedDefaultYear && !defaultIsProvisional;
    let pickedDefault = false;

    // Cold start only — manual setSelectedUnion/year keeps hasResolvedDefaultYear.
    if (!resolvedDefault) {
      const homeUnit = await getHomeUnit();
      if (generation !== refreshGeneration) return;
      const picked = pickDefaultElectionForStudent(catalog, homeUnit);
      if (picked) {
        requestUnion = picked.union;
        requestYear = picked.year;
        pickedDefault = true;
      } else if (defaultIsProvisional && requestUnion && requestYear) {
        // Catalog unreachable — stay on the saved election already on screen.
      } else {
        // Offline / empty catalog — still land on recent UTGSU seed years.
        requestUnion = "UTGSU";
        requestYear = yearsForUnion("UTGSU", yearsByUnion)[0] ?? "2026";
      }
      resolvedDefault = true;
    }

    let allowed = yearsForUnion(requestUnion, yearsByUnion);
    // Prefer this union's open race; never leave year blank when catalog has one.
    if (allowed.length > 0) {
      const openForUnion = catalog.find(
        (e) =>
          e.votingOpen &&
          e.type.trim().toUpperCase() === requestUnion.trim().toUpperCase() &&
          allowed.includes(e.year),
      );
      if (!requestYear || !allowed.includes(requestYear)) {
        requestYear = openForUnion?.year ?? allowed[0]!;
      }
    } else if (!requestUnion) {
      requestUnion = "UTGSU";
      allowed = yearsForUnion("UTGSU", yearsByUnion);
      requestYear = allowed[0] ?? "2026";
    }

    // Never leave the saved election's data under a different union or year.
    const keepData = matchesRequest(get().data, requestUnion, requestYear);
    // Without a catalog the pick is still a guess, so the next refresh redoes it.
    if (pickedDefault) defaultIsProvisional = false;
    set({
      ...(keepData ? {} : { data: emptySnapshot(requestYear, requestUnion) }),
      electionCatalog: catalog,
      yearsByUnion,
      selectedUnion: requestUnion,
      selectedYear: requestYear,
      hasResolvedDefaultYear: resolvedDefault,
    });

    try {
      // Prefer year+type; if this union has no catalog years yet, ask by type only
      // so an open ITCA (etc.) still loads before /elections is deployed.
      const res = await fetchPublicAppData({
        ...(requestYear ? { year: requestYear } : {}),
        type: requestUnion,
        signal,
      });

      if (generation !== refreshGeneration) return;
      if (get().selectedUnion !== requestUnion) return;

      const apiYear =
        res.data.electionYear != null ? String(res.data.electionYear) : "";
      const apiType =
        res.data.electionType != null
          ? String(res.data.electionType).trim().toUpperCase()
          : "";

      // Never accept a blank/mismatched type — that re-labels UTGSU as ECOMANSA.
      if (
        !requestUnion ||
        !apiType ||
        !sameUnion(apiType, requestUnion) ||
        !matchesRequest(res.data, requestUnion, requestYear || "")
      ) {
        // Prefer valid cache over seed votes when the API payload mismatches.
        const cached = requestYear
          ? await getCachedAppData(requestUnion, requestYear)
          : null;
        if (cacheLooksValid(cached, requestUnion, requestYear)) {
          const mergedCached = mergeApiData(
            requestUnion,
            requestYear,
            cached.data,
          );
          rememberSnapshot(requestUnion, requestYear, mergedCached);
          set({
            data: mergedCached,
            source: "cache",
            cachedAt: cached.cachedAt,
            isLoading: false,
            error: "Loaded election did not match your union selection",
          });
          return;
        }
        set({
          data: emptySnapshot(requestYear || "", requestUnion),
          source: "dummy",
          cachedAt: null,
          isLoading: false,
          error: "Loaded election did not match your union selection",
        });
        return;
      }

      const resolvedYear = apiYear || requestYear;
      if (resolvedYear) {
        const nextYears = {
          ...yearsByUnion,
          [requestUnion.trim().toUpperCase()]: mergeYearLists(
            yearsByUnion[requestUnion.trim().toUpperCase()] ?? [],
            [resolvedYear],
          ),
        };
        yearsByUnion = nextYears;
        allowed = yearsForUnion(requestUnion, yearsByUnion);
        requestYear = resolvedYear;
      }

      if (requestYear && apiYear && apiYear !== requestYear) {
        set({
          data: emptySnapshot(requestYear, requestUnion),
          source: "dummy",
          cachedAt: null,
          isLoading: false,
          error: "Loaded election did not match your year selection",
          yearsByUnion,
          selectedYear: requestYear,
        });
        return;
      }

      const merged = preserveStreamTotals(mergeApiData(
        requestUnion,
        requestYear || apiYear || "",
        res.data,
      ), get().data);
      const cachedAt = new Date().toISOString();
      const finalYear = requestYear || apiYear || get().selectedYear;
      if (finalYear) {
        rememberSnapshot(requestUnion, finalYear, merged);
        void setCachedAppData(requestUnion, finalYear, merged);
        void setLastHomeElection(requestUnion, finalYear);
        if (pickedDefault) void setDefaultHomeElection(requestUnion, finalYear);
      }
      set({
        data: merged,
        source: "api",
        cachedAt,
        isLoading: false,
        error: null,
        yearsByUnion,
        selectedYear: finalYear,
        selectedUnion: requestUnion,
        hasBootstrapped: true,
      });
    } catch (err) {
      if (signal.aborted || generation !== refreshGeneration) return;

      const cached = requestYear
        ? await getCachedAppData(requestUnion, requestYear)
        : null;
      if (generation !== refreshGeneration) return;
      if (get().selectedUnion !== requestUnion) return;

      if (cacheLooksValid(cached, requestUnion, requestYear)) {
        const mergedCached = mergeApiData(
          requestUnion,
          requestYear,
          cached.data,
        );
        rememberSnapshot(requestUnion, requestYear, mergedCached);
        set({
          data: mergedCached,
          source: "cache",
          cachedAt: cached.cachedAt,
          isLoading: false,
          error: "Could not refresh — showing last saved results",
        });
        return;
      }

      // Never paint stripped seed as “Final · 0 votes” — that looks like a wipe
      // when the API was only blocked (CORS / offline). Empty shell + error.
      set({
        data: emptySnapshot(requestYear || "", requestUnion),
        source: "dummy",
        cachedAt: null,
        isLoading: false,
        error:
          err instanceof Error
            ? err.message
            : "Could not load election results",
      });
    }
  },

  refreshLive: async (opts) => {
    if (get().isLoading) return;
    const requestUnion = get().selectedUnion;
    const requestYear = get().selectedYear;
    const requestElectionId = get().data.electionId;
    if (!requestUnion || !requestElectionId) return;
    const fresh = opts?.fresh === true;

    try {
      const res = await fetchPublicAppData({
        ...(requestYear ? { year: requestYear } : {}),
        type: requestUnion,
        // Interval / focus polls share the server TTL; only post-cast forces bypass.
        ...(fresh ? { fresh: true } : {}),
        ifNoneMatch: fresh ? undefined : liveEtagByKey[liveEtagKey(requestUnion, requestYear)],
      });
      if (res.notModified) return;
      if (res.etag) {
        liveEtagByKey[liveEtagKey(requestUnion, requestYear)] = res.etag;
      }
      if (get().isLoading) return;
      if (get().selectedUnion !== requestUnion) return;
      if (
        !sameUnion(String(res.data.electionType || ""), requestUnion) ||
        !matchesRequest(res.data, requestUnion, requestYear || "")
      ) {
        return;
      }

      const apiYear =
        res.data.electionYear != null ? String(res.data.electionYear) : "";
      if (requestYear && apiYear && apiYear !== requestYear) return;

      if (get().data.electionId !== requestElectionId) return;
      if (
        res.data.electionId === requestElectionId &&
        get().data.resultsVisibility === "official" &&
        res.data.resultsVisibility !== "official"
      ) return;
      const merged = preserveStreamTotals(mergeApiData(
        requestUnion,
        requestYear || apiYear || "",
        res.data,
      ), get().data);
      const finalYear = requestYear || apiYear || get().selectedYear;
      if (finalYear) {
        rememberSnapshot(requestUnion, finalYear, merged);
        void setCachedAppData(requestUnion, finalYear, merged);
      }
      set({
        data: merged,
        source: "api",
        cachedAt: new Date().toISOString(),
        error: null,
        selectedYear: finalYear,
      });
    } catch {
      // Keep the totals already on screen.
    }
  },

  applyLiveTotals: (electionId, totals) => {
    const { data } = get();
    if (data.electionId !== electionId || data.resultsVisibility !== "live") return;

    activeLiveElectionId = electionId;
    const stations = Object.entries(totals.votesByCandidateByStation);
    const next = {
      ...data,
      recordedTotalVotes: totals.ballotCount,
      approvedStationVoteTotalsByName: totals.totalsByStationName,
      votesByCandidateByStation: totals.votesByCandidateByStation,
      candidates: data.candidates.map((candidate) => ({
        ...candidate,
        votes: totals.votesByCandidate[candidate.id] ?? 0,
        votesByStation: Object.fromEntries(stations.flatMap(([name, votes]) =>
          votes[candidate.id] ? [[name, votes[candidate.id]]] : [],
        )),
      })),
    };
    set({ data: next, source: "api", cachedAt: new Date().toISOString(), error: null });
  },

  stopLiveTotals: (electionId) => {
    if (activeLiveElectionId === electionId) activeLiveElectionId = undefined;
  },
}));
