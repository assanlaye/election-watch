import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";

import type { Candidate } from "@/data/types";
import { useBallotStore } from "@/store/ballotStore";

/** How long the chosen card shows "Selected" before the next seat opens. */
const SHOW_SELECTION_MS = 500;

type PendingAdvance = {
  candidateId: string;
  timer: ReturnType<typeof setTimeout>;
};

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
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const pending = useRef<PendingAdvance | null>(null);

  const cancelAdvance = useCallback(() => {
    if (pending.current) clearTimeout(pending.current.timer);
    pending.current = null;
  }, []);

  // Leaving the seat, election or screen drops the move; the choice is already
  // saved, and tapping it again continues.
  useEffect(() => cancelAdvance, [cancelAdvance, electionId, positionIndex]);

  const cancelSelection = useCallback(() => {
    cancelAdvance();
    setSelectionError(null);
  }, [cancelAdvance]);

  const selectCandidate = (candidate: Pick<Candidate, "id" | "name">) => {
    const position = positions[positionIndex];
    if (!position || !electionId || !canSelect) return;
    // A double tap must not restart the pause.
    if (pending.current?.candidateId === candidate.id) return;

    cancelAdvance();
    if (!useBallotStore.getState().selectCandidate(position, candidate.id)) {
      setSelectionError("Couldn’t save your selection. Try again.");
      return;
    }

    setSelectionError(null);
    AccessibilityInfo.announceForAccessibility(
      `${candidate.name} selected for ${position}.`,
    );

    const timer = setTimeout(() => {
      pending.current = null;
      const store = useBallotStore.getState();
      if (
        store.phase !== "ballot" ||
        store.electionId !== electionId ||
        store.positionIndex !== positionIndex
      ) {
        return;
      }
      store.selectAndAdvance(position, candidate.id, positions);
    }, SHOW_SELECTION_MS);
    pending.current = { candidateId: candidate.id, timer };
  };

  return {
    cancelSelection,
    selectCandidate,
    selectionError,
  };
}
