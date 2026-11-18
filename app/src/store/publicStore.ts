import { create } from "zustand";

import { candidatePhotoFor } from "@/constants/images";
import { dummyUserAppData } from "@/data/dummy";
import { ecomansa2026Data } from "@/data/ecomansa-2026";
import { itca2026Data } from "@/data/itca-2026";
import type { UserAppData } from "@/data/types";
import { utgsu2025Data } from "@/data/utgsu-2025";
import {
  fetchPublicAppData,
  fetchPublicElections,
  type PublicElectionSummary,
} from "@/lib/api";
import {
  filterPositionsForUnion,
  isPositionAllowedForUnion,
} from "@/lib/positions";
import {
  getCachedAppData,
  getLastHomeElection,
  setCachedAppData,
  setLastHomeElection,
} from "@/lib/storage";

/** Snapshot key: `${type}:${year}` — unions stay isolated. */
export const ELECTION_SNAPSHOTS: Record<string, UserAppData> = {
  "UTGSU:2026": dummyUserAppData,
  "UTGSU:2025": utgsu2025Data,
  "ITCA:2026": itca2026Data,
  "ECOMANSA:2026": ecomansa2026Data,
  "2026": dummyUserAppData,
  "2025": utgsu2025Data,
};

/**
 * Offline seed years only. Live years come from `/api/public/elections`.
 */
const SEED_YEARS_BY_UNION: Record<string, string[]> = {
  UTGSU: ["2026", "2025"],
  ITCA: ["2026"],
  ECOMANSA: ["2026"],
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
  for (const key of Object.keys(map)) {
    map[key] = mergeYearLists(map[key]!, SEED_YEARS_BY_UNION[key] ?? []);
  }
  // Keep seeded UTGSU years available offline even if catalog is empty.
  if (!map.UTGSU) {
    map.UTGSU = [...(SEED_YEARS_BY_UNION.UTGSU ?? [])];
  }
  return map;
}

function pickDefaultElection(
  catalog: PublicElectionSummary[],
): { union: string; year: string } | null {
  const open =
    catalog.find((e) => e.votingOpen) ??
    catalog.find((e) => e.status === "open");
  if (open) {
    return { union: open.type.trim().toUpperCase(), year: open.year };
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
  const seed = snapshotFor(union, year);
  const seedByName = new Map(seed.candidates.map((c) => [c.name, c]));
  // Photos may fall back to seed assets — never seed/fake vote totals.
  const candidates = apiData.candidates
    .filter((c) => isPositionAllowedForUnion(union, c.position))
    .map((c) => {
      const seedMatch = seedByName.get(c.name);
      const local = candidatePhotoFor(c.name);
      const photo = local ?? seedMatch?.photo ?? c.photo;
      return {
        ...c,
        photo,
        votes: typeof c.votes === "number" ? c.votes : 0,
      };
    });
  return {
    ...apiData,
    // Always pin to the user's selection — never let another union leak in.
    electionYear: year,
    electionType: union,
    candidates,
    positions: filterPositionsForUnion(
      union,
      apiData.positions?.length
        ? apiData.positions
        : [...new Set(candidates.map((c) => c.position))],
    ),
  };
}

function matchesRequest(
  apiData: UserAppData,
  union: string,
  year: string,
): boolean {
  const apiYear = apiData.electionYear != null ? String(apiData.electionYear) : "";
  const apiType = apiData.electionType != null ? String(apiData.electionType) : "";
  if (apiYear && apiYear !== year) return false;
  if (apiType && !sameUnion(apiType, union)) return false;
  return true;
}

let refreshGeneration = 0;
let refreshAbort: AbortController | null = null;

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
    const last = await getLastHomeElection();
    if (last) {
      const cached = await getCachedAppData(last.union, last.year);
      if (cached) {
        set({
          selectedUnion: last.union,
          selectedYear: last.year,
          data: mergeApiData(last.union, last.year, cached.data),
          source: "cache",
          cachedAt: cached.cachedAt,
          isLoading: true,
          // Still false so refresh() prefers the currently open election.
          hasResolvedDefaultYear: false,
          hasBootstrapped: true,
          yearsByUnion: {
            [last.union.trim().toUpperCase()]: [last.year],
          },
        });
        void get().refresh();
        return;
      }
    }
    set({ hasBootstrapped: true, isLoading: true });
    void get().refresh();
  },

  setSelectedYear: (year) => {
    const union = get().selectedUnion;
    const allowed = yearsForUnion(union, get().yearsByUnion);
    if (allowed.length > 0 && !allowed.includes(year)) return;
    set({
      selectedYear: year,
      data: snapshotFor(union, year),
      source: "cache",
      cachedAt: null,
      isLoading: allowed.length > 0,
      error: null,
      hasResolvedDefaultYear: true,
    });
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
    set({
      selectedUnion: union,
      selectedYear: year,
      data:
        year
          ? snapshotFor(union, year)
          : emptySnapshot("", union),
      source: "cache",
      cachedAt: null,
      // Always hit the API — catalog may be empty until /elections is deployed,
      // but type-only app-data can still resolve the open race.
      isLoading: true,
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
    let resolvedDefault = get().hasResolvedDefaultYear;

    // First load: land on the open election, not hardcoded UTGSU 2026.
    if (!resolvedDefault) {
      const picked = pickDefaultElection(catalog);
      if (picked) {
        requestUnion = picked.union;
        requestYear = picked.year;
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
    }

    set({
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
          : requestUnion;

      if (apiType && !sameUnion(apiType, requestUnion)) {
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
          data: snapshotFor(requestUnion, requestYear),
          source: "dummy",
          cachedAt: null,
          isLoading: false,
          error: "Loaded election did not match your year selection",
          yearsByUnion,
          selectedYear: requestYear,
        });
        return;
      }

      const merged = mergeApiData(
        requestUnion,
        requestYear || apiYear || "",
        res.data,
      );
      const cachedAt = new Date().toISOString();
      const finalYear = requestYear || apiYear || get().selectedYear;
      if (finalYear) {
        void setCachedAppData(requestUnion, finalYear, merged);
        void setLastHomeElection(requestUnion, finalYear);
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

      if (cached) {
        set({
          data: mergeApiData(requestUnion, requestYear, cached.data),
          source: "cache",
          cachedAt: cached.cachedAt,
          isLoading: false,
          error: null,
        });
        return;
      }

      set({
        data: requestYear
          ? snapshotFor(requestUnion, requestYear)
          : emptySnapshot("", requestUnion),
        source: requestYear ? "dummy" : "cache",
        cachedAt: null,
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to load app data",
      });
    }
  },
}));
