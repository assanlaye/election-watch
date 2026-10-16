import { create } from "zustand";

import { clearBallotCast, getBallotCast, setBallotCast } from "@/lib/storage";

export type BallotPhase = "ballot" | "review" | "done";

type BallotStore = {
  pollingStation: string | null;
  /** position → candidateId */
  selections: Record<string, string>;
  positionIndex: number;
  phase: BallotPhase;
  cast: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  reset: () => void;
  setStation: (station: string) => void;
  selectCandidate: (position: string, candidateId: string) => void;
  setPositionIndex: (index: number) => void;
  goReview: () => void;
  backToBallot: () => void;
  submit: () => Promise<void>;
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

  hydrate: async () => {
    const cast = await getBallotCast();
    set({
      cast,
      hydrated: true,
      phase: cast ? "done" : get().phase,
    });
  },

  reset: () => set({ ...initial, phase: "ballot" }),

  setStation: (station) =>
    set({
      pollingStation: station,
      selections: {},
      positionIndex: 0,
      phase: "ballot",
    }),

  selectCandidate: (position, candidateId) =>
    set((s) => ({
      selections: { ...s.selections, [position]: candidateId },
    })),

  setPositionIndex: (index) => set({ positionIndex: index }),

  goReview: () => set({ phase: "review" }),

  backToBallot: () => set({ phase: "ballot" }),

  submit: async () => {
    const station = get().pollingStation ?? undefined;
    await setBallotCast(station);
    set({ cast: true, phase: "done" });
  },

  showDone: () => set({ phase: "done" }),

  clearCastForTesting: async () => {
    await clearBallotCast();
    set({ ...initial, cast: false, hydrated: true, phase: "ballot" });
  },
}));
