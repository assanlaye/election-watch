import { BrandColors } from "@/constants/themeColors";
import type { Candidate } from "@/data/types";

export const INDEPENDENT_COLOR_MAP = {
  Gray: "#9ca3af",
  Turquoise: "#0f766e",
  Violet: "#7c3aed",
  Black: "#111827",
  Orange: "#ea580c",
  Brown: "#92400e",
  Pink: "#ec4899",
} as const;

export const INDEPENDENT_COLORS = [
  "#facc15",
  "#9ca3af",
  "#0f766e",
  "#7c3aed",
  "#ea580c",
] as const;

export function getCandidateBarColor(
  candidate: Candidate,
  positionCandidates: Candidate[],
): string {
  if (candidate.party === "Alliance") return BrandColors.alliance;
  if (candidate.party === "Coalition") return BrandColors.coalition;

  if (
    candidate.independentColor &&
    candidate.independentColor in INDEPENDENT_COLOR_MAP
  ) {
    return INDEPENDENT_COLOR_MAP[
      candidate.independentColor as keyof typeof INDEPENDENT_COLOR_MAP
    ];
  }

  const candidateIndex = positionCandidates.findIndex(
    (item) => item.id === candidate.id,
  );
  const independentIndex =
    positionCandidates
      .slice(0, candidateIndex + 1)
      .filter((item) => item.party === "Independent").length - 1;

  return INDEPENDENT_COLORS[
    Math.max(0, independentIndex) % INDEPENDENT_COLORS.length
  ];
}
