import { create } from "zustand";

import { candidatePhotoFor } from "@/constants/images";
import { dummyUserAppData } from "@/data/dummy";
import { itca2026Data } from "@/data/itca-2026";
import { ELECTION_TITLE, ELECTION_YEAR, type UserAppData } from "@/data/types";
import { utgsu2025Data } from "@/data/utgsu-2025";
import { fetchPublicAppData } from "@/lib/api";
import {
  filterPositionsForUnion,
  isPositionAllowedForUnion,
} from "@/lib/positions";

/** Snapshot key: `${type}:${year}` — unions stay isolated. */
export const ELECTION_SNAPSHOTS: Record<string, UserAppData> = {
  "UTGSU:2026": dummyUserAppData,
  "UTGSU:2025": utgsu2025Data,
  "ITCA:2026": itca2026Data,
  "2026": dummyUserAppData,
  "2025": utgsu2025Data,
};

export const AVAILABLE_ELECTION_YEARS = ["2026", "2025", "2024"];

type PublicStore = {
  selectedYear: string;
  selectedUnion: string;
  data: UserAppData;
  isLoading: boolean;
  source: "api" | "dummy" | "cache";
  error: string | null;
  /** After first API resolve, honor the user's year/union dropdown choice. */
  hasResolvedDefaultYear: boolean;
  setSelectedYear: (year: string) => void;
  setSelectedUnion: (union: string) => void;
  refresh: () => Promise<void>;
};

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
  const candidates = apiData.candidates
    .filter((c) => isPositionAllowedForUnion(union, c.position))
    .map((c) => {
      const seedMatch = seedByName.get(c.name);
      const local = candidatePhotoFor(c.name);
      const photo = local ?? seedMatch?.photo ?? c.photo;
      return { ...c, photo };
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
  selectedYear: ELECTION_YEAR,
  selectedUnion: ELECTION_TITLE,
  data: snapshotFor(ELECTION_TITLE, ELECTION_YEAR),
  isLoading: false,
  source: "dummy",
  error: null,
  hasResolvedDefaultYear: false,

  setSelectedYear: (year) => {
    const union = get().selectedUnion;
    set({
      selectedYear: year,
      // Swap slate immediately so ITCA/UTGSU never flash across each other.
      data: snapshotFor(union, year),
      source: "cache",
      isLoading: true,
      error: null,
      hasResolvedDefaultYear: true,
    });
    void get().refresh();
  },

  setSelectedUnion: (union) => {
    const year = get().selectedYear;
    set({
      selectedUnion: union,
      data: snapshotFor(union, year),
      source: "cache",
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

    const state = get();
    const requestYear = state.selectedYear;
    const requestUnion = state.selectedUnion;

    set({ isLoading: true, error: null });
    try {
      // Always scope by both union and year so same-year races stay separate.
      const res = await fetchPublicAppData({
        year: requestYear,
        type: requestUnion,
        signal,
      });

      if (generation !== refreshGeneration) return;
      if (
        get().selectedYear !== requestYear ||
        get().selectedUnion !== requestUnion
      ) {
        return;
      }

      if (!matchesRequest(res.data, requestUnion, requestYear)) {
        set({
          data: snapshotFor(requestUnion, requestYear),
          source: "dummy",
          isLoading: false,
          error: "Loaded election did not match your union/year selection",
          hasResolvedDefaultYear: true,
        });
        return;
      }

      set({
        selectedYear: requestYear,
        selectedUnion: requestUnion,
        data: mergeApiData(requestUnion, requestYear, res.data),
        source: "api",
        isLoading: false,
        error: null,
        hasResolvedDefaultYear: true,
      });
    } catch (err) {
      if (signal.aborted || generation !== refreshGeneration) return;
      set({
        data: snapshotFor(requestUnion, requestYear),
        source: "dummy",
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to load app data",
        hasResolvedDefaultYear: true,
      });
    }
  },
}));
