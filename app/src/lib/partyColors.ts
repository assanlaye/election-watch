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

/** Known party display colors (UTGSU + ITCA dummy camps). */
export const PARTY_COLOR_BY_NAME: Record<string, string> = {
  Alliance: BrandColors.alliance,
  Coalition: BrandColors.coalition,
  "Team Red": "#d50000",
  "Team Blue": "#1565c0",
  // Legacy ITCA names (pre-rename)
  "Team Dynamic": "#d50000",
  "Innovation and Excellence Team": "#1565c0",
};

export function getPartyColor(partyName: string | undefined | null): string | null {
  if (!partyName) return null;
  const direct = PARTY_COLOR_BY_NAME[partyName];
  if (direct) return direct;
  const key = Object.keys(PARTY_COLOR_BY_NAME).find(
    (name) => name.toLowerCase() === partyName.trim().toLowerCase(),
  );
  return key ? PARTY_COLOR_BY_NAME[key]! : null;
}

export function getCandidateBarColor(
  candidate: Candidate,
  positionCandidates: Candidate[],
): string {
  const partyColor = getPartyColor(candidate.party);
  if (partyColor) return partyColor;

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
