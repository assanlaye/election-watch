import type { Candidate } from "@/data/types";
import {
  PARTY_COLOR_BY_NAME,
  TEAM_BLUE,
  TEAM_RED,
  getPartyColor,
} from "../../../shared/partyRules";

export { PARTY_COLOR_BY_NAME, TEAM_BLUE, TEAM_RED, getPartyColor };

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
  const partyColor = getPartyColor(candidate.party);
  if (partyColor) return partyColor;

  const accent = candidate.independentColor?.trim();
  if (accent) {
    if (accent.startsWith("#")) return accent;
    if (accent in INDEPENDENT_COLOR_MAP) {
      return INDEPENDENT_COLOR_MAP[
        accent as keyof typeof INDEPENDENT_COLOR_MAP
      ];
    }
  }

  const candidateIndex = positionCandidates.findIndex(
    (item) => item.id === candidate.id,
  );
  const independentIndex =
    positionCandidates
      .slice(0, candidateIndex + 1)
      .filter((item) => {
        const p = (item.party || "").trim().toLowerCase();
        return p === "independent" || p.startsWith("independent");
      }).length - 1;

  return INDEPENDENT_COLORS[
    Math.max(0, independentIndex) % INDEPENDENT_COLORS.length
  ];
}

/**
 * Solid on the left, then a long ease into the track.
 * The last stop is fully transparent so the tip has no visible edge.
 */
export type GradientStops = readonly [string, string, ...string[]];

export function getCandidateBarFadeColors(hex: string): GradientStops {
  const n = hex.replace("#", "");
  const full =
    n.length === 3
      ? n
          .split("")
          .map((c) => c + c)
          .join("")
      : n;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const rgba = (alpha: number) => `rgba(${r},${g},${b},${alpha})`;
  return [rgba(1), rgba(0.92), rgba(0.62), rgba(0.28), rgba(0.08), rgba(0)];
}

export const BAR_FADE_LOCATIONS: readonly [number, number, ...number[]] = [
  0, 0.38, 0.62, 0.8, 0.92, 1,
];
