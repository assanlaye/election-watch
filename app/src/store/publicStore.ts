import { create } from "zustand";

import { dummyUserAppData } from "@/data/dummy";
import { ELECTION_YEAR, type UserAppData } from "@/data/types";
import { utgsu2025Data } from "@/data/utgsu-2025";
import { fetchPublicAppData } from "@/lib/api";

export const ELECTION_SNAPSHOTS: Record<string, UserAppData> = {
  "2026": dummyUserAppData,
  "2025": utgsu2025Data,
};

export const AVAILABLE_ELECTION_YEARS = Object.keys(ELECTION_SNAPSHOTS).sort(
  (a, b) => Number(b) - Number(a),
);

type PublicStore = {
  selectedYear: string;
  data: UserAppData;
  isLoading: boolean;
  source: "api" | "dummy" | "cache";
  error: string | null;
  /** After first API resolve, honor the user's year dropdown choice. */
  hasResolvedDefaultYear: boolean;
  setSelectedYear: (year: string) => void;
  refresh: () => Promise<void>;
};

function emptySnapshot(year: string): UserAppData {
  return {
    electionId: "",
    electionYear: year,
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

function snapshotFor(year: string): UserAppData {
  return ELECTION_SNAPSHOTS[year] ?? emptySnapshot(year);
}

function mergeApiData(year: string, apiData: UserAppData): UserAppData {
  // Keep local photo assets when API returns empty photo URLs.
  const seed = snapshotFor(year);
  const seedByName = new Map(seed.candidates.map((c) => [c.name, c]));
  return {
    ...apiData,
    electionYear: apiData.electionYear ?? year,
    candidates: apiData.candidates.map((c) => {
      const seedMatch = seedByName.get(c.name);
      const photo =
        c.photo && String(c.photo).length > 0
          ? c.photo
          : (seedMatch?.photo ?? c.photo);
      return { ...c, photo };
    }),
  };
}

export const usePublicStore = create<PublicStore>((set, get) => ({
  selectedYear: ELECTION_YEAR,
  data: snapshotFor(ELECTION_YEAR),
  isLoading: false,
  source: "dummy",
  error: null,
  hasResolvedDefaultYear: false,

  setSelectedYear: (year) => {
    set({
      selectedYear: year,
      data: snapshotFor(year),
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
      // First load: no year filter → API returns the open-for-voting election.
      const res = await fetchPublicAppData(
        resolveDefault ? {} : { year: state.selectedYear },
      );
      const year =
        resolveDefault && res.data.electionYear
          ? String(res.data.electionYear)
          : state.selectedYear;
      set({
        selectedYear: year,
        data: mergeApiData(year, res.data),
        source: "api",
        isLoading: false,
        error: null,
        hasResolvedDefaultYear: true,
      });
    } catch (err) {
      set({
        data: snapshotFor(state.selectedYear),
        source: "dummy",
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to load app data",
        hasResolvedDefaultYear: true,
      });
    }
  },
}));
