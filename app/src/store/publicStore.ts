import { create } from "zustand";

import { candidatePhotoFor } from "@/constants/images";
import { dummyUserAppData } from "@/data/dummy";
import { itca2026Data } from "@/data/itca-2026";
import { ELECTION_TITLE, ELECTION_YEAR, type UserAppData } from "@/data/types";
import { utgsu2025Data } from "@/data/utgsu-2025";
import { fetchPublicAppData } from "@/lib/api";

/** Snapshot key: `${type}:${year}` with legacy year-only aliases for UTGSU. */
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

function mergeApiData(
  union: string,
  year: string,
  apiData: UserAppData,
): UserAppData {
  const seed = snapshotFor(union, year);
  const seedByName = new Map(seed.candidates.map((c) => [c.name, c]));
  return {
    ...apiData,
    electionYear: apiData.electionYear ?? year,
    electionType: apiData.electionType ?? union,
    candidates: apiData.candidates.map((c) => {
      const seedMatch = seedByName.get(c.name);
      // Prefer bundled portraits — API returns relative /candidates_profiles paths
      // that do not load on device without an absolute host.
      const local = candidatePhotoFor(c.name);
      const photo = local ?? seedMatch?.photo ?? c.photo;
      return { ...c, photo };
    }),
  };
}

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
      data: snapshotFor(union, year),
      source: "dummy",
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
      source: "dummy",
      isLoading: true,
      error: null,
      hasResolvedDefaultYear: true,
    });
    void get().refresh();
  },

  refresh: async () => {
    const state = get();
    const resolveDefault = !state.hasResolvedDefaultYear;
    set({ isLoading: true, error: null });
    try {
      const res = await fetchPublicAppData(
        resolveDefault
          ? {}
          : { year: state.selectedYear, type: state.selectedUnion },
      );
      const year =
        resolveDefault && res.data.electionYear
          ? String(res.data.electionYear)
          : state.selectedYear;
      const union =
        resolveDefault && res.data.electionType
          ? String(res.data.electionType)
          : state.selectedUnion;
      set({
        selectedYear: year,
        selectedUnion: union,
        data: mergeApiData(union, year, res.data),
        source: "api",
        isLoading: false,
        error: null,
        hasResolvedDefaultYear: true,
      });
    } catch (err) {
      set({
        data: snapshotFor(state.selectedUnion, state.selectedYear),
        source: "dummy",
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to load app data",
        hasResolvedDefaultYear: true,
      });
    }
  },
}));
