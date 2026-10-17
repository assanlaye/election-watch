import { create } from "zustand";

import { dummyUserAppData } from "@/data/dummy";
import { ELECTION_YEAR, type UserAppData } from "@/data/types";
import { utgsu2025Data } from "@/data/utgsu-2025";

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
  setSelectedYear: (year: string) => void;
  refresh: () => void;
};

function snapshotFor(year: string): UserAppData {
  return ELECTION_SNAPSHOTS[year] ?? ELECTION_SNAPSHOTS[ELECTION_YEAR] ?? dummyUserAppData;
}

export const usePublicStore = create<PublicStore>((set, get) => ({
  selectedYear: ELECTION_YEAR,
  data: snapshotFor(ELECTION_YEAR),
  isLoading: false,
  setSelectedYear: (year) => {
    if (!ELECTION_SNAPSHOTS[year]) return;
    set({ selectedYear: year, data: snapshotFor(year), isLoading: false });
  },
  refresh: () => {
    const year = get().selectedYear;
    set({ data: snapshotFor(year), isLoading: false });
  },
}));
