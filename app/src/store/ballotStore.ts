import { create } from "zustand";

import { castBallot } from "@/lib/api";
import { clearBallotCast, getBallotCast, setBallotCast } from "@/lib/storage";
import { usePublicStore } from "@/store/publicStore";

export type BallotPhase = "ballot" | "review" | "done";

type BallotStore = {
  pollingStation: string | null;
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
  setStation: (station: string) => void;
  selectCandidate: (position: string, candidateId: string) => void;
  setPositionIndex: (index: number) => void;
  goReview: () => void;
  backToBallot: () => void;
  submit: (voterKey: string) => Promise<void>;
  showDone: () => void;
  clearCastForTesting: () => Promise<void>;
};

const initial = {
  pollingStation: null as string | null,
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
    const cast = await getBallotCast();
    set({
      cast,
      hydrated: true,
      phase: cast ? "done" : get().phase,
    });
  },

  reset: () => set({ ...initial, phase: "ballot", submitError: null }),

  setStation: (station) =>
    set({
      pollingStation: station,
      selections: {},
      positionIndex: 0,
      phase: "ballot",
      submitError: null,
    }),

  selectCandidate: (position, candidateId) =>
    set((s) => ({
      selections: { ...s.selections, [position]: candidateId },
    })),

  setPositionIndex: (index) => set({ positionIndex: index }),

  goReview: () => set({ phase: "review" }),

  backToBallot: () => set({ phase: "ballot" }),

  submit: async (voterKey) => {
    const stationName = get().pollingStation;
    if (!stationName) {
      set({ submitError: "Choose a polling station first." });
      return;
    }
    if (!voterKey) {
      set({ submitError: "Sign in is required to cast a ballot." });
      return;
    }

    const publicData = usePublicStore.getState().data;
    set({ submitting: true, submitError: null });
    try {
      await castBallot({
        electionId: publicData.electionId,
        year: publicData.electionYear,
        stationName,
        voterKey,
        selections: get().selections,
      });
      await setBallotCast(stationName);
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
