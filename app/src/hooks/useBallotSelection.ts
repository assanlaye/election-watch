import { useCallback, useState } from "react";
import { AccessibilityInfo } from "react-native";

import type { Candidate } from "@/data/types";
import { useBallotStore } from "@/store/ballotStore";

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

  const cancelSelection = useCallback(() => {
    setSelectionError(null);
  }, []);

  const selectCandidate = (candidate: Pick<Candidate, "id" | "name">) => {
    const position = positions[positionIndex];
    if (!position || !electionId || !canSelect) return;

    const saved = useBallotStore
      .getState()
      .selectAndAdvance(position, candidate.id, positions);
    if (!saved) {
      setSelectionError("Couldn’t save your selection. Try again.");
      return;
    }

    setSelectionError(null);
    AccessibilityInfo.announceForAccessibility(
      `${candidate.name} selected for ${position}.`,
    );
  };

  return {
    cancelSelection,
    selectCandidate,
    selectionError,
  };
}
