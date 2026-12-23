import { create } from "zustand";

import {
  normalizeItcaProgram,
  utgsuStationForHome,
} from "@/constants/homeAssociations";
import {
  castBallot,
  fetchEligibleElections,
  fetchMyBallot,
  type EligibleElection,
} from "@/lib/api";
import { canCastForElectionType } from "@/lib/electionAccess";
import { resolveHomeUnit } from "@/lib/homeUnit";
import { getIsOnline } from "@/lib/network";
import { positionsMatch } from "@/lib/positions";
import { syncPushHomeUnit } from "@/lib/push";
import {
  bindBallotStorageAccount,
  clearBallotCast,
  clearBallotDraft,
  clearCastFlags,
  clearHomeUnit,
  getBallotCast,
  getBallotDraft,
  getBallotSelections,
  getItcaProgram,
  setBallotCast,
  setBallotDraft,
  setBallotSelections,
  setItcaProgram as persistItcaProgram,
} from "@/lib/storage";
import { notifyVoteRecorded } from "@/lib/voteNotification";
import { syncWebPushHomeUnit } from "@/lib/webPush";
import { usePublicStore } from "@/store/publicStore";

export type BallotPhase = "ballot" | "review" | "done";

export function getSelectionForPosition(
  selections: Record<string, string>,
  position: string,
) {
  return selections[position] || Object.entries(selections).find(
    ([key]) => positionsMatch(key, position),
  )?.[1];
}

function sameElectionType(a: string, b: string) {
  return a.trim().toUpperCase() === b.trim().toUpperCase();
}

/** Keep only the union picked on Home (optionally matching year). */
function electionsForHomeSelection(
  open: EligibleElection[],
  targetType: string | null,
  targetYear: string | null,
): EligibleElection[] {
  // No Home/target union → do not guess UTGSU (or any first open race).
  if (!targetType) return [];
  const byType = open.filter((e) =>
    sameElectionType(e.type || e.title, targetType),
  );
  if (!byType.length) return [];
  if (!targetYear) return byType;
  const byYear = byType.filter((e) => String(e.year) === String(targetYear));
  return byYear.length ? byYear : byType;
}

/** Prefer Home selection; never require a second chooser screen. */
function resolveElectionId(
  open: EligibleElection[],
  currentId: string | null,
  targetType: string | null,
  targetYear: string | null,
): string | null {
  const scoped = electionsForHomeSelection(open, targetType, targetYear);
  if (currentId && scoped.some((e) => e.id === currentId)) return currentId;
  return scoped[0]?.id ?? null;
}

type BallotStore = {
  pollingStation: string | null;
  homeUnitCode: string | null;
  /** ITCA academic program code (CS / IS / TELECOM) used as polling station. */
  itcaProgram: string | null;
  electionId: string | null;
  /** Union the user started Vote from on Home (e.g. ITCA) — skips the chooser. */
  targetElectionType: string | null;
  eligibleElections: EligibleElection[];
  /** position → candidateId */
  selections: Record<string, string>;
  positionIndex: number;
  phase: BallotPhase;
  cast: boolean;
  hydrated: boolean;
  savingSelection: boolean;
  submitting: boolean;
  submitError: string | null;
  /** Optional Clerk homeUnit restores association when device cache is empty. */
  hydrate: (
    clerkHome?: string | null,
    clerkUserId?: string | null,
  ) => Promise<void>;
  reset: () => void;
  startBallot: (electionId: string, electionType: string) => boolean;
  setTargetElectionType: (type: string | null) => void;
  setStation: (station: string, homeUnit: string) => void;
  /** Sign-out: the next student must choose their own association. */
  clearAssociation: () => Promise<void>;
  setItcaProgram: (code: string) => void;
  loadEligibleElections: () => Promise<void>;
  /** Record a choice and stay on the seat, so the voter can see it selected. */
  selectCandidate: (position: string, candidateId: string) => boolean;
  /** Record a choice and move to the next unfinished seat in one update. */
  selectAndAdvance: (
    position: string,
    candidateId: string,
    positions: string[],
  ) => boolean;
  setPositionIndex: (index: number) => void;
  goReview: () => void;
  backToBallot: () => void;
  setSelections: (selections: Record<string, string>) => void;
  submit: (
    voterKey: string,
    stationNameOverride?: string,
    opts?: { accessToken?: string | null; matNumber?: string },
  ) => Promise<void>;
  showDone: () => void;
  /**
   * Reconcile local cast lock with the server. If admins wiped ballots,
   * unlock Vote on refresh; if a ballot still exists, keep one-vote lock.
   */
  syncCastFromServer: (opts: {
    electionId: string;
    voterKey: string;
    matNumber?: string;
    accessToken?: string | null;
  }) => Promise<void>;
  clearCastForTesting: () => Promise<void>;
};

const initial = {
  pollingStation: null as string | null,
  homeUnitCode: null as string | null,
  itcaProgram: null as string | null,
  electionId: null as string | null,
  targetElectionType: null as string | null,
  eligibleElections: [] as EligibleElection[],
  selections: {} as Record<string, string>,
  positionIndex: 0,
  phase: "ballot" as BallotPhase,
};

/** Account of the most recent hydrate; older reads for another account are dropped. */
let hydratingAccount: string | null = null;

export const useBallotStore = create<BallotStore>((set, get) => ({
  ...initial,
  cast: false,
  hydrated: false,
  savingSelection: false,
  submitting: false,
  submitError: null,

  hydrate: async (clerkHome?: string | null, clerkUserId?: string | null) => {
    bindBallotStorageAccount(clerkUserId);
    const account = clerkUserId?.trim() || null;
    hydratingAccount = account;
    const castAtStart = get().cast;
    const [storedCast, resolvedHome, selections, draft] = await Promise.all([
      getBallotCast(),
      resolveHomeUnit({ userId: account, clerkHome }),
      getBallotSelections(),
      get().electionId ? null : getBallotDraft(),
    ]);
    const homeUnit = resolvedHome?.toUpperCase() ?? null;
    // Read after the association: another student's program is cleared with it.
    const localProgram = homeUnit ? await getItcaProgram() : null;
    const itcaProgram = normalizeItcaProgram(localProgram);
    // A newer hydrate for another account owns the state now.
    if (hydratingAccount !== account) return;
    const current = get();
    // If the server check changed `cast` during these reads, it wins over the
    // older stored value.
    const cast = current.cast !== castAtStart ? current.cast : storedCast;
    // An active ballot owns its progress. A storage read can finish after
    // the student starts a new ballot from Home or moves to another position.
    const ballotInProgress =
      Boolean(current.electionId) &&
      !cast &&
      (current.positionIndex > 0 || Object.keys(current.selections).length > 0);
    if (ballotInProgress) {
      set({
        cast,
        homeUnitCode: homeUnit,
        pollingStation: homeUnit,
        itcaProgram,
        hydrated: true,
      });
      return;
    }
    const savedDraft = current.electionId ? null : draft;
    const receiptSelections = Object.keys(selections).length > 0
      ? selections
      : current.selections;
    const restoredSelections = cast
      ? receiptSelections
      : savedDraft?.selections ?? current.selections;
    const draftPhase = current.electionId && current.phase === "review"
      ? "review"
      : "ballot";
    set({
      cast,
      homeUnitCode: homeUnit,
      pollingStation: homeUnit,
      itcaProgram,
      selections: restoredSelections,
      positionIndex: cast
        ? current.positionIndex
        : savedDraft?.positionIndex ?? current.positionIndex,
      hydrated: true,
      phase: cast ? "done" : draftPhase,
    });
  },

  reset: () => {
    bindBallotStorageAccount(null);
    set({
      ...initial,
      // Association is permanent — never wipe it when resetting a ballot draft.
      homeUnitCode: get().homeUnitCode,
      pollingStation: get().pollingStation ?? get().homeUnitCode,
      itcaProgram: get().itcaProgram,
      // Keep the election the user started from Home across association confirm.
      targetElectionType: get().targetElectionType,
      phase: "ballot",
      submitError: null,
    });
  },

  setTargetElectionType: (type) => {
    const next = type?.trim() ? type.trim() : null;
    const prev = get().targetElectionType;
    const changed =
      (next || "").toUpperCase() !== (prev || "").toUpperCase();
    // Only wipe a draft when switching TO another race — never when clearing
    // targetElectionType(null), which used to snap mid-vote progress to 0.
    if (changed && next && get().electionId) {
      void clearBallotDraft().catch(() => {});
      set({
        targetElectionType: next,
        electionId: null,
        eligibleElections: [],
        selections: {},
        positionIndex: 0,
        phase: "ballot",
        submitError: null,
      });
      return;
    }
    set({ targetElectionType: next });
  },

  setStation: (station, homeUnit) => {
    void syncPushHomeUnit(homeUnit);
    void syncWebPushHomeUnit(homeUnit);
    void clearBallotDraft().catch(() => {});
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

  clearAssociation: async () => {
    await clearHomeUnit();
    set({ homeUnitCode: null, pollingStation: null, itcaProgram: null });
  },

  setItcaProgram: (code) => {
    const program = normalizeItcaProgram(code);
    if (!program) return;
    void persistItcaProgram(program);
    set({ itcaProgram: program, submitError: null });
  },

  startBallot: (electionId, electionType) => {
    if (get().cast || get().submitting) return false;
    void clearBallotDraft().catch(() => {
      // The active ballot still starts clean if local storage is unavailable.
    });
    set({
      electionId,
      targetElectionType: electionType,
      eligibleElections: [],
      selections: {},
      positionIndex: 0,
      phase: "ballot",
      submitError: null,
    });
    return true;
  },

  loadEligibleElections: async () => {
    const home = get().homeUnitCode;
    if (!home) {
      set({ eligibleElections: [], electionId: null });
      return;
    }
    const pub = usePublicStore.getState();
    const targetType =
      get().targetElectionType || pub.selectedUnion || null;
    const targetYear = pub.selectedYear || null;
    // Never open a ballot for another association (browse-only on Home).
    // Do NOT clear electionId here while a draft is in progress — that race
    // remounted the ballot and reset voters to step 1 (~8%).
    if (targetType && !canCastForElectionType(targetType, home)) {
      const midDraft =
        !get().cast &&
        (get().positionIndex > 0 || Object.keys(get().selections).length > 0);
      if (midDraft) {
        set({ eligibleElections: [] });
        return;
      }
      set({
        eligibleElections: [],
        electionId: null,
        targetElectionType: null,
      });
      return;
    }
    // Persist Home choice so ballot never falls back to a multi-election picker.
    if (targetType && !get().targetElectionType) {
      set({ targetElectionType: targetType });
    }

    // Use the election Home already loaded so Vote isn't blocked on eligible-elections.
    const homeData = pub.data;
    const homeMatches =
      Boolean(homeData.electionId) &&
      Boolean(homeData.votingOpen) &&
      Boolean(targetType) &&
      sameElectionType(String(homeData.electionType || ""), targetType!) &&
      (!targetYear ||
        String(homeData.electionYear || "") === String(targetYear));
    if (homeMatches && homeData.electionId && !get().electionId) {
      set({ electionId: homeData.electionId });
    }

    const previousId = get().electionId;
    try {
      const res = await fetchEligibleElections(home);
      const open = res.elections.filter((e) => e.votingOpen);
      const scoped = electionsForHomeSelection(open, targetType, targetYear);
      const resolved =
        resolveElectionId(
          open,
          get().electionId,
          targetType,
          targetYear,
        ) || (homeMatches ? homeData.electionId : null);
      // Keep the in-progress election if a transient resolve returns null.
      set({
        eligibleElections: scoped,
        electionId: resolved ?? get().electionId ?? previousId,
      });
    } catch {
      // Fall back to Home's open election instead of spinning forever.
      set({
        eligibleElections: [],
        electionId:
          get().electionId ??
          previousId ??
          (homeMatches ? homeData.electionId : null),
      });
    }
  },

  selectCandidate: (position, candidateId) => {
    const before = get();
    if (before.cast || before.phase !== "ballot" || !before.electionId) {
      return false;
    }
    const selections = Object.fromEntries(
      Object.entries(before.selections).filter(([key]) => !positionsMatch(key, position)),
    );
    selections[position] = candidateId;
    set({ selections });
    void setBallotDraft({
      selections,
      positionIndex: before.positionIndex,
    }).catch(() => {
      // The in-memory ballot remains authoritative for this session.
    });
    return true;
  },

  selectAndAdvance: (position, candidateId, positions) => {
    const before = get();
    if (before.cast || before.phase !== "ballot" || !before.electionId) {
      return false;
    }

    const selections = Object.fromEntries(
      Object.entries(before.selections).filter(([key]) => !positionsMatch(key, position)),
    );
    selections[position] = candidateId;

    const allChosen =
      positions.length > 0 &&
      positions.every((seat) => getSelectionForPosition(selections, seat));
    const nextOpen = positions.findIndex(
      (seat, index) =>
        index > before.positionIndex && !getSelectionForPosition(selections, seat),
    );

    let positionIndex = before.positionIndex;
    let phase: BallotPhase = "ballot";
    if (allChosen) {
      phase = "review";
    } else if (nextOpen >= 0) {
      positionIndex = nextOpen;
    } else if (before.positionIndex + 1 < positions.length) {
      positionIndex = before.positionIndex + 1;
    }

    // One in-memory update. Disk persistence must never gate the next seat.
    set({ selections, positionIndex, phase, savingSelection: false });
    void setBallotDraft({ selections, positionIndex }).catch(() => {
      // The in-memory ballot remains authoritative for this session.
    });
    return true;
  },

  setSelections: (selections) =>
    set({
      selections: { ...selections },
    }),

  setPositionIndex: (index) => {
    const positionIndex = Math.max(0, Math.floor(index));
    set({ positionIndex });
    if (!get().cast) {
      void setBallotDraft({
        selections: get().selections,
        positionIndex,
      }).catch(() => {
        // The selections were saved before changing positions.
      });
    }
  },

  goReview: () => set({ phase: "review" }),

  backToBallot: () => set({ phase: "ballot" }),

  submit: async (voterKey, stationNameOverride, opts) => {
    if (get().cast) {
      set({
        submitError: "You have already cast a ballot for this election.",
        phase: "done",
      });
      return;
    }
    const homeUnit = get().homeUnitCode;
    const publicData = usePublicStore.getState().data;
    const electionType = (
      publicData.electionType ||
      get().targetElectionType ||
      ""
    )
      .trim()
      .toUpperCase();
    // UTGSU: campus school code from home association (ITCA → SITC, …).
    // ITCA: academic program (CS / IS / TELECOM) as virtual polling station.
    // Other associations: station is the union code itself.
    if (!homeUnit) {
      set({ submitError: "Confirm your home association first." });
      return;
    }
    const campusStation =
      electionType === "UTGSU" ? utgsuStationForHome(homeUnit) : null;
    if (electionType === "UTGSU" && !campusStation) {
      set({
        submitError: `Unknown home association "${homeUnit}" for UTGSU station.`,
      });
      return;
    }
    const itcaProgram =
      electionType === "ITCA"
        ? normalizeItcaProgram(get().itcaProgram || stationNameOverride)
        : null;
    if (electionType === "ITCA" && !itcaProgram) {
      set({
        submitError: "Select your ITCA program before casting a ballot.",
      });
      return;
    }
    const stationName =
      electionType === "UTGSU"
        ? campusStation
        : electionType === "ITCA"
          ? itcaProgram
          : stationNameOverride ||
            electionType ||
            get().pollingStation ||
            homeUnit;
    if (!opts?.accessToken) {
      set({ submitError: "Sign in is required to cast a ballot." });
      return;
    }
    void voterKey;

    const online = await getIsOnline();
    if (!online) {
      set({
        submitError:
          "You are offline. Connect to the internet to cast your ballot.",
      });
      return;
    }

    const electionId = get().electionId || publicData.electionId;
    const selections = get().selections;
    if (!Object.keys(selections).length) {
      set({ submitError: "Select a candidate for every position first." });
      return;
    }
    set({ submitting: true, submitError: null });
    try {
      await castBallot({
        electionId,
        year: publicData.electionYear,
        stationName: stationName || undefined,
        homeUnit,
        voterKey,
        matNumber: opts?.matNumber,
        accessToken: opts?.accessToken,
        selections,
      });
      // Persist exactly what the voter submitted — no defaults, no fills.
      await setBallotSelections(selections);
      await setBallotCast(stationName || homeUnit);
      await clearBallotDraft();
      void notifyVoteRecorded();
      set({ cast: true, selections, phase: "done", submitting: false });
      // Bypass server TTL so the cast ballot appears in totals immediately.
      void usePublicStore.getState().refreshLive({ fresh: true });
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

  syncCastFromServer: async ({
    electionId,
    voterKey,
    matNumber,
    accessToken,
  }) => {
    if (!electionId || !accessToken) return;
    void voterKey;
    void matNumber;
    try {
      const online = await getIsOnline();
      if (!online) return;

      const mine = await fetchMyBallot({
        electionId,
        accessToken,
      });

      if (!mine) {
        // No server ballot is normal while drafting. Only wipe local state when
        // unlocking a previously cast vote (admin wipe / retest) — never reset
        // mid-ballot progress (positionIndex / selections).
        if (get().cast) {
          await clearCastFlags();
          set({
            cast: false,
            selections: {},
            positionIndex: 0,
            phase: "ballot",
            submitError: null,
          });
        }
        return;
      }

      const localSelections = await getBallotSelections();
      const restored =
        Object.keys(localSelections).length > 0
          ? localSelections
          : get().selections;
      if (Object.keys(restored).length > 0) {
        await setBallotSelections(restored);
      }
      await setBallotCast();
      set({
        cast: true,
        selections: restored,
        phase: "done",
      });
    } catch {
      // Keep local cast state on transient errors — never invent a vote.
    }
  },

  clearCastForTesting: async () => {
    const home = get().homeUnitCode;
    const program = get().itcaProgram;
    await clearBallotCast();
    set({
      ...initial,
      homeUnitCode: home,
      pollingStation: home,
      itcaProgram: program,
      cast: false,
      hydrated: true,
      phase: "ballot",
      submitError: null,
    });
  },
}));
