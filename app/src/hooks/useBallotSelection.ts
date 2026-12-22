import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, AppState, Platform } from "react-native";
import {
  cancelAnimation,
  Easing,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import type { Candidate } from "@/data/types";
import { getSelectionForPosition, useBallotStore } from "@/store/ballotStore";

const CONFIRMATION_MS = 450;
const TRANSITION_MS = 220;
const ADVANCE_WATCHDOG_MS = 2500;

type Destination = number | "review";

type SelectionFeedback = {
  candidateId: string;
  previousCandidateId: string | undefined;
  announcement?: string;
  destination?: Destination;
};

type Attempt = {
  id: number;
  electionId: string;
  positionIndex: number;
  position: string;
  candidateId: string;
  timer?: ReturnType<typeof setTimeout>;
  watchdog?: ReturnType<typeof setTimeout>;
};

function appIsActive() {
  const state = AppState.currentState;
  return !state || state === "active" || state === "unknown";
}

function isCurrentBallot(attempt: Attempt, requireSavedSelection = false) {
  const store = useBallotStore.getState();
  return (
    appIsActive() &&
    !store.cast &&
    store.phase === "ballot" &&
    store.electionId === attempt.electionId &&
    store.positionIndex === attempt.positionIndex &&
    (!requireSavedSelection ||
      getSelectionForPosition(store.selections, attempt.position) ===
        attempt.candidateId)
  );
}

function nextDestination(
  positions: string[],
  positionIndex: number,
  selections: Record<string, string>,
): Destination | undefined {
  const allChosen =
    positions.length > 0 &&
    positions.every((seat) => getSelectionForPosition(selections, seat));
  if (allChosen) return "review";
  const nextOpen = positions.findIndex(
    (seat, index) =>
      index > positionIndex && !getSelectionForPosition(selections, seat),
  );
  if (nextOpen >= 0) return nextOpen;
  if (positionIndex + 1 < positions.length) return positionIndex + 1;
  return undefined;
}

async function playSelectionHaptic() {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return;
  try {
    const haptics = await import("expo-haptics");
    if (!appIsActive()) return;
    if (Platform.OS === "android") {
      await haptics.performAndroidHapticsAsync(haptics.AndroidHaptics.Segment_Tick);
    } else {
      await haptics.impactAsync(haptics.ImpactFeedbackStyle.Light);
    }
  } catch {
    // Haptics are optional, including on older development builds.
  }
}

export function useBallotSelection({
  canSelect,
  electionId,
  positionIndex,
  positions,
}: {
  canSelect: boolean;
  electionId: string | null;
  positionIndex: number;
  positions: string[];
}) {
  const [feedback, setFeedback] = useState<SelectionFeedback | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const initiallyReduced = useReducedMotion();
  const [reduceMotion, setReduceMotion] = useState(initiallyReduced);
  const reduceMotionRef = useRef(initiallyReduced);
  const pending = useRef<Attempt | null>(null);
  const nextId = useRef(0);
  const progress = useSharedValue(0);

  const clearAttemptTimers = (attempt: Attempt | null) => {
    clearTimeout(attempt?.timer);
    clearTimeout(attempt?.watchdog);
  };

  const cancelSelection = useCallback(() => {
    clearAttemptTimers(pending.current);
    pending.current = null;
    cancelAnimation(progress);
    progress.set(0);
    setFeedback(null);
    setSelectionError(null);
  }, [progress]);

  useFocusEffect(useCallback(() => cancelSelection, [cancelSelection]));

  useEffect(
    () => cancelSelection,
    [canSelect, cancelSelection, electionId, positionIndex],
  );

  useEffect(() => {
    const appState = AppState.addEventListener("change", (state) => {
      if (state !== "active") cancelSelection();
    });
    let settingChanged = false;
    let listening = true;
    const updateMotion = (enabled: boolean) => {
      reduceMotionRef.current = enabled;
      setReduceMotion(enabled);
    };
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        settingChanged = true;
        updateMotion(enabled);
      },
    );
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (listening && !settingChanged) updateMotion(enabled);
      })
      .catch(() => {});
    return () => {
      listening = false;
      appState?.remove();
      motion.remove();
    };
  }, [cancelSelection]);

  const finishSelection = useCallback(
    (id: number, destination: Destination) => {
      const attempt = pending.current;
      if (attempt?.id !== id) return;
      const current = isCurrentBallot(attempt, true);
      cancelSelection();
      if (!current) return;

      const store = useBallotStore.getState();
      if (destination === "review") store.goReview();
      else store.setPositionIndex(destination);
    },
    [cancelSelection],
  );

  const selectCandidate = async (candidate: Pick<Candidate, "id" | "name">) => {
    const position = positions[positionIndex];
    if (pending.current || !position || !electionId || !canSelect) return;
    const store = useBallotStore.getState();
    if (store.savingSelection) return;

    const id = ++nextId.current;
    const attempt: Attempt = {
      id,
      electionId,
      positionIndex,
      position,
      candidateId: candidate.id,
    };
    if (!isCurrentBallot(attempt)) return;

    pending.current = attempt;
    const previousCandidateId = getSelectionForPosition(
      store.selections,
      position,
    );
    setSelectionError(null);
    progress.set(0);
    setFeedback({ candidateId: candidate.id, previousCandidateId });

    try {
      const saved = await store.selectCandidate(position, candidate.id);
      if (pending.current !== attempt) return;
      if (!saved || !isCurrentBallot(attempt, true)) {
        cancelSelection();
        setSelectionError("Couldn’t save your selection. Try again.");
        return;
      }
    } catch {
      if (pending.current === attempt) {
        cancelSelection();
        setSelectionError("Couldn’t save your selection. Try again.");
      }
      return;
    }

    const destination = nextDestination(
      positions,
      positionIndex,
      useBallotStore.getState().selections,
    );
    const announcement = `${candidate.name} selected for ${position}.`;
    setFeedback({
      candidateId: candidate.id,
      previousCandidateId,
      announcement,
      destination,
    });
    AccessibilityInfo.announceForAccessibility(announcement);
    if (!reduceMotionRef.current) void playSelectionHaptic();

    const advance = () => {
      if (pending.current !== attempt) return;
      if (destination === undefined) {
        cancelSelection();
        return;
      }
      finishSelection(id, destination);
    };

    // Advance on the JS thread. Do not wait for Reanimated callbacks —
    // those can stall on web and leave every Vote button locked.
    attempt.watchdog = setTimeout(advance, ADVANCE_WATCHDOG_MS);
    attempt.timer = setTimeout(() => {
      if (pending.current !== attempt) return;
      if (!reduceMotionRef.current && destination !== undefined) {
        try {
          progress.set(
            withTiming(1, {
              duration: TRANSITION_MS,
              easing: Easing.inOut(Easing.cubic),
            }),
          );
        } catch {
          // Animation is optional; navigation still has to complete.
        }
        attempt.timer = setTimeout(advance, TRANSITION_MS);
        return;
      }
      advance();
    }, CONFIRMATION_MS);
  };

  return {
    cancelSelection,
    feedback,
    progress,
    reduceMotion,
    selectCandidate,
    selectionError,
  };
}
