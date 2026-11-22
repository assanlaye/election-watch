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

export const TEAM_RED = "#d50000";
export const TEAM_BLUE = "#1565c0";

/** Known party display colors (UTGSU + ITCA + associations). */
export const PARTY_COLOR_BY_NAME: Record<string, string> = {
  Alliance: BrandColors.alliance,
  Coalition: BrandColors.coalition,
  "Team Red": TEAM_RED,
  "Team Blue": TEAM_BLUE,
  "Team Dynamic": TEAM_RED,
  DYNAMIC: TEAM_RED,
  Dynamic: TEAM_RED,
  "Team Alliance": TEAM_RED,
  "Innovation and Excellence": TEAM_BLUE,
  "Innovation and Excellence Team": TEAM_BLUE,
  IE: TEAM_BLUE,
  Excellence: TEAM_BLUE,
};

/**
 * Resolve display color for a party/camp name.
 * Team Red → red, Team Blue → blue (also matches short names / legacy labels).
 */
export function getPartyColor(partyName: string | undefined | null): string | null {
  if (!partyName) return null;
  const trimmed = partyName.trim();
  const direct = PARTY_COLOR_BY_NAME[trimmed];
  if (direct) return direct;

  const key = Object.keys(PARTY_COLOR_BY_NAME).find(
    (name) => name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (key) return PARTY_COLOR_BY_NAME[key]!;

  const lower = trimmed.toLowerCase();
  // Name-based: anything with "red" / "blue" (ITCA Team Red / Team Blue).
  if (/\bred\b/.test(lower) || lower.includes("team red")) return TEAM_RED;
  if (/\bblue\b/.test(lower) || lower.includes("team blue")) return TEAM_BLUE;
  if (lower.includes("dynamic") || lower.includes("alliance")) {
    // Only treat as red for ITCA-style names, not UTGSU "Alliance" (already mapped).
    if (lower.includes("team") || lower.includes("dynamic")) return TEAM_RED;
  }
  if (lower.includes("innovation") || lower.includes("excellence")) {
    return TEAM_BLUE;
  }

  return null;
}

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
 * Admin-style soft tip: solid → 55% → near-transparent along the fill.
 * Use with expo-linear-gradient (start left → end right).
 */
export function getCandidateBarFadeColors(hex: string): [string, string, string] {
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
  return [hex, `rgba(${r},${g},${b},0.55)`, `rgba(${r},${g},${b},0.08)`];
}

export const BAR_FADE_LOCATIONS: [number, number, number] = [0, 0.55, 1];
