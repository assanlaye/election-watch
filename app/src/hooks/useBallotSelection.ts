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
import { scheduleOnRN } from "react-native-worklets";

import type { Candidate } from "@/data/types";
import { getSelectionForPosition, useBallotStore } from "@/store/ballotStore";

const TOUCH_RESPONSE_MS = 100;
const CONFIRMATION_MS = 1000;
const TRANSITION_MS = 250;
const MIN_VISIBLE_CONFIRMATION_MS = 750;
const SAVE_TIMEOUT_MS = 4000;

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
};

function isCurrentBallot(attempt: Attempt, requireSavedSelection = false) {
  const store = useBallotStore.getState();
  return (
    (!AppState.currentState || AppState.currentState === "active") &&
    !store.cast &&
    store.phase === "ballot" &&
    store.electionId === attempt.electionId &&
    store.positionIndex === attempt.positionIndex &&
    (!requireSavedSelection || getSelectionForPosition(store.selections, attempt.position) === attempt.candidateId)
  );
}

async function playSelectionHaptic() {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return;
  try {
    const haptics = await import("expo-haptics");
    if (AppState.currentState !== "active") return;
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

  const cancelSelection = useCallback(() => {
    clearTimeout(pending.current?.timer);
    pending.current = null;
    cancelAnimation(progress);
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
    const motion = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      settingChanged = true;
      updateMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (listening && !settingChanged) updateMotion(enabled);
    }).catch(() => {});
    return () => {
      listening = false;
      appState?.remove();
      motion.remove();
    };
  }, [cancelSelection]);

  const finishSelection = useCallback((id: number, destination: Destination) => {
    const attempt = pending.current;
    if (attempt?.id !== id) return;
    const current = isCurrentBallot(attempt, true);
    cancelSelection();
    if (!current) return;

    const store = useBallotStore.getState();
    if (destination === "review") store.goReview();
    else store.setPositionIndex(destination);
  }, [cancelSelection]);

  const selectCandidate = async (candidate: Pick<Candidate, "id" | "name">) => {
    const position = positions[positionIndex];
    if (pending.current || !position || !electionId || !canSelect) return;
    const store = useBallotStore.getState();
    if (store.savingSelection) return;

    const id = ++nextId.current;
    const attempt: Attempt = { id, electionId, positionIndex, position, candidateId: candidate.id };
    if (!isCurrentBallot(attempt)) return;

    pending.current = attempt;
    const startedAt = performance.now();
    const previousCandidateId = getSelectionForPosition(store.selections, position);
    setSelectionError(null);
    progress.set(0);
    setFeedback({ candidateId: candidate.id, previousCandidateId });

    try {
      let saveTimeout: ReturnType<typeof setTimeout> | undefined;
      const saveResult = await Promise.race([
        store.selectCandidate(position, candidate.id).then((saved) => ({ saved, timedOut: false })),
        new Promise<{ saved: false; timedOut: true }>((resolve) => {
          saveTimeout = setTimeout(() => resolve({ saved: false, timedOut: true }), SAVE_TIMEOUT_MS);
        }),
      ]);
      if (saveTimeout) clearTimeout(saveTimeout);
      if (pending.current !== attempt) return;
      if (saveResult.timedOut) {
        cancelSelection();
        setSelectionError("Couldn’t save your selection. Try again.");
        return;
      }
      if (!saveResult.saved || !isCurrentBallot(attempt, true)) {
        cancelSelection();
        return;
      }
    } catch {
      if (pending.current === attempt) {
        cancelSelection();
        setSelectionError("Couldn’t save your selection. Try again.");
      }
      return;
    }

    attempt.timer = setTimeout(() => {
      if (pending.current !== attempt) return;
      if (!isCurrentBallot(attempt, true)) {
        cancelSelection();
        return;
      }
      const { selections } = useBallotStore.getState();
      const nextOpen = positions.findIndex((seat, index) => (
        index > positionIndex && !getSelectionForPosition(selections, seat)
      ));
      const allChosen = positions.every(
        (seat) => getSelectionForPosition(selections, seat),
      );
      let destination: Destination | undefined;
      if (allChosen) destination = "review";
      else if (nextOpen >= 0) destination = nextOpen;
      else if (positionIndex + 1 < positions.length) destination = positionIndex + 1;
      const announcement = `${candidate.name} selected for ${position}.`;
      setFeedback({ candidateId: candidate.id, previousCandidateId, announcement, destination });
      AccessibilityInfo.announceForAccessibility(announcement);
      if (!reduceMotionRef.current) void playSelectionHaptic();

      attempt.timer = setTimeout(() => {
        if (pending.current !== attempt) return;
        if (destination === undefined || !isCurrentBallot(attempt, true)) {
          cancelSelection();
          return;
        }
        if (reduceMotionRef.current) {
          finishSelection(id, destination);
          return;
        }
        progress.set(withTiming(1, {
          duration: TRANSITION_MS,
          easing: Easing.inOut(Easing.cubic),
        }, (finished) => {
          if (finished) scheduleOnRN(finishSelection, id, destination);
        }));
        attempt.timer = setTimeout(() => {
          finishSelection(id, destination);
        }, TRANSITION_MS + 300);
      }, Math.max(MIN_VISIBLE_CONFIRMATION_MS, CONFIRMATION_MS - (performance.now() - startedAt)));
    }, Math.max(0, TOUCH_RESPONSE_MS - (performance.now() - startedAt)));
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
