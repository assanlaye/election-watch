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
  /** Clerk user id whose ballot state is currently loaded. */
  userId: string | null;
  hydrate: (userId: string | null | undefined) => Promise<void>;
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
  userId: null,

  hydrate: async (userId) => {
    const nextId = userId ?? null;
    const prevId = get().userId;

    if (!nextId) {
      set({
        ...initial,
        cast: false,
        hydrated: true,
        userId: null,
      });
      return;
    }

    if (prevId && prevId !== nextId) {
      set({
        ...initial,
        cast: false,
        hydrated: false,
        userId: nextId,
      });
    }

    const cast = await getBallotCast(nextId);
    set({
      cast,
      hydrated: true,
      userId: nextId,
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
    const userId = get().userId;
    if (!userId) return;
    const station = get().pollingStation ?? undefined;
    await setBallotCast(userId, station);
    set({ cast: true, phase: "done" });
  },

  showDone: () => set({ phase: "done" }),

  clearCastForTesting: async () => {
    const userId = get().userId;
    if (userId) await clearBallotCast(userId);
    set({ ...initial, cast: false, hydrated: true, userId, phase: "ballot" });
  },
}));
