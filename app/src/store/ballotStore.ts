import { create } from "zustand";

import { castBallot, fetchEligibleElections, type EligibleElection } from "@/lib/api";
import { syncPushHomeUnit } from "@/lib/push";
import {
  clearBallotCast,
  getBallotCast,
  getHomeUnit,
  setBallotCast,
  setHomeUnit as persistHomeUnit,
} from "@/lib/storage";
import { usePublicStore } from "@/store/publicStore";

export type BallotPhase = "ballot" | "review" | "done";

type BallotStore = {
  pollingStation: string | null;
  homeUnitCode: string | null;
  electionId: string | null;
  eligibleElections: EligibleElection[];
  /** position → candidateId */
  selections: Record<string, string>;
  positionIndex: number;
  phase: BallotPhase;
  cast: boolean;
  hydrated: boolean;
  submitting: boolean;
  submitError: string | null;
  hydrate: () => Promise<void>;
  reset: () => void;
  setStation: (station: string, homeUnit: string) => void;
  setElectionId: (electionId: string) => void;
  loadEligibleElections: () => Promise<void>;
  selectCandidate: (position: string, candidateId: string) => void;
  setPositionIndex: (index: number) => void;
  goReview: () => void;
  backToBallot: () => void;
  submit: (voterKey: string, stationNameOverride?: string) => Promise<void>;
  showDone: () => void;
  clearCastForTesting: () => Promise<void>;
};

const initial = {
  pollingStation: null as string | null,
  homeUnitCode: null as string | null,
  electionId: null as string | null,
  eligibleElections: [] as EligibleElection[],
  selections: {} as Record<string, string>,
  positionIndex: 0,
  phase: "ballot" as BallotPhase,
};

export const useBallotStore = create<BallotStore>((set, get) => ({
  ...initial,
  cast: false,
  hydrated: false,
  submitting: false,
  submitError: null,

  hydrate: async () => {
    const [cast, homeUnit] = await Promise.all([
      getBallotCast(),
      getHomeUnit(),
    ]);
    set({
      cast,
      homeUnitCode: homeUnit,
      hydrated: true,
      phase: cast ? "done" : get().phase,
    });
  },

  reset: () => set({ ...initial, phase: "ballot", submitError: null }),

  setStation: (station, homeUnit) => {
    void persistHomeUnit(homeUnit);
    void syncPushHomeUnit(homeUnit);
    set({
      pollingStation: station,
      homeUnitCode: homeUnit,
      electionId: null,
      eligibleElections: [],
      selections: {},
      positionIndex: 0,
      phase: "ballot",
      submitError: null,
    });
  },

  setElectionId: (electionId) =>
    set({
      electionId,
      selections: {},
      positionIndex: 0,
      phase: "ballot",
      submitError: null,
    }),

  loadEligibleElections: async () => {
    const home = get().homeUnitCode;
    if (!home) {
      set({ eligibleElections: [], electionId: null });
      return;
    }
    try {
      const res = await fetchEligibleElections(home);
      const open = res.elections.filter((e) => e.votingOpen);
      set({
        eligibleElections: open,
        electionId: get().electionId ?? open[0]?.id ?? null,
      });
    } catch {
      // Offline fallback: UTGSU + home from local store keys.
      const pub = usePublicStore.getState();
      const fallback: EligibleElection[] = [
        {
          id: pub.data.electionId || "local-utgsu",
          title: "UTGSU",
          year: pub.selectedYear,
          type: "UTGSU",
          status: "open",
          closesAt: pub.data.closesAt ?? null,
          votingOpen: true,
        },
      ];
      if (home.toUpperCase() !== "UTGSU") {
        fallback.push({
          id: `local-${home.toLowerCase()}`,
          title: home,
          year: pub.selectedYear,
          type: home,
          status: "open",
          closesAt: null,
          votingOpen: true,
        });
      }
      set({
        eligibleElections: fallback,
        electionId: get().electionId ?? fallback[0]?.id ?? null,
      });
    }
  },

  selectCandidate: (position, candidateId) =>
    set((s) => ({
      selections: { ...s.selections, [position]: candidateId },
    })),

  setPositionIndex: (index) => set({ positionIndex: index }),

  goReview: () => set({ phase: "review" }),

  backToBallot: () => set({ phase: "ballot" }),

  submit: async (voterKey, stationNameOverride?: string) => {
    const homeUnit = get().homeUnitCode;
    const stationName =
      stationNameOverride || get().pollingStation || homeUnit;
    if (!homeUnit) {
      set({ submitError: "Confirm your home association first." });
      return;
    }
    if (!voterKey) {
      set({ submitError: "Sign in is required to cast a ballot." });
      return;
    }

    const publicData = usePublicStore.getState().data;
    const electionId = get().electionId || publicData.electionId;
    set({ submitting: true, submitError: null });
    try {
      await castBallot({
        electionId,
        year: publicData.electionYear,
        stationName: stationName || undefined,
        homeUnit,
        voterKey,
        selections: get().selections,
      });
      await setBallotCast(stationName || homeUnit);
      set({ cast: true, phase: "done", submitting: false });
    } catch (err) {
      set({
        submitting: false,
        submitError:
          err instanceof Error ? err.message : "Could not submit ballot",
      });
      throw err;
    }
  },

  showDone: () => set({ phase: "done" }),

  clearCastForTesting: async () => {
    await clearBallotCast();
    set({
      ...initial,
      cast: false,
      hydrated: true,
      phase: "ballot",
      submitError: null,
    });
  },
}));
