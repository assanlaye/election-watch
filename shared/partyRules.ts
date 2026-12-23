/** Default camps for SoSHSA and any association without its own slate. */
export const ASSOCIATION_PARTIES = ["Team Red", "Team Blue"] as const;

/** ECOMANSA default camps. */
export const ECOMANSA_PARTIES = ["Team Competences", "Team Salvation"] as const;

/** ITCA default camps. */
export const ITCA_DEFAULT_PARTIES = [
  "Team Dynamic",
  "Innovation and Excellence",
] as const;

export const UTGSU_PARTIES = ["Alliance", "Coalition"] as const;

export const INDEPENDENT_PARTY = "Independent";

export const TEAM_RED = "#d50000";
export const TEAM_BLUE = "#1565c0";
export const TEAM_PURPLE = "#6a1b9a";

export const PARTY_COLOR_BY_NAME: Record<string, string> = {
  Alliance: TEAM_RED,
  Coalition: TEAM_BLUE,
  "Team Red": TEAM_RED,
  "Team Blue": TEAM_BLUE,
  "Team Competences": TEAM_RED,
  "Team Salvation": TEAM_PURPLE,
  "Team Dynamic": TEAM_RED,
  DYNAMIC: TEAM_RED,
  Dynamic: TEAM_RED,
  "Team Alliance": TEAM_RED,
  "Innovation and Excellence": TEAM_BLUE,
  "Innovation and Excellence Team": TEAM_BLUE,
  IE: TEAM_BLUE,
  Excellence: TEAM_BLUE,
};

export function isIndependentParty(party: string | null | undefined) {
  const n = (party || "").trim().toLowerCase();
  if (!n) return false;
  if (n === "independent") return true;
  return (
    n.startsWith("independent ·") ||
    n.startsWith("independent (") ||
    n.startsWith("independent-") ||
    n.startsWith("independent ")
  );
}

function unionCode(union: string | null | undefined) {
  return (union || "").trim().toUpperCase();
}

/**
 * True when a camp/party name belongs to another election family.
 * UTGSU = Alliance/Coalition. ITCA = Team Dynamic / Innovation and Excellence.
 * Other associations = Team Red/Blue. Independents are never foreign.
 */
export function isForeignPartyName(
  union: string | null | undefined,
  partyName: string | null | undefined,
): boolean {
  if (isIndependentParty(partyName)) return false;
  const key = (partyName || "").trim().toLowerCase();
  if (!key) return false;
  const code = unionCode(union);
  if (code === "UTGSU") {
    return (
      key === "team red" ||
      key === "team blue" ||
      key === "team dynamic" ||
      key === "innovation and excellence" ||
      key === "innovation and excellence team" ||
      key === "team alliance"
    );
  }
  if (code === "ITCA") {
    return (
      key === "alliance" ||
      key === "coalition" ||
      key === "team red" ||
      key === "team blue"
    );
  }
  return (
    key === "alliance" ||
    key === "coalition" ||
    key === "team dynamic" ||
    key === "innovation and excellence" ||
    key === "innovation and excellence team"
  );
}

/** Resolve a known party color. Returns null for independents / unknown names. */
export function getPartyColor(
  partyName: string | undefined | null,
): string | null {
  if (!partyName) return null;
  const trimmed = partyName.trim();
  const direct = PARTY_COLOR_BY_NAME[trimmed];
  if (direct) return direct;

  const key = Object.keys(PARTY_COLOR_BY_NAME).find(
    (name) => name.toLowerCase() === trimmed.toLowerCase(),
  );
  if (key) return PARTY_COLOR_BY_NAME[key]!;

  const lower = trimmed.toLowerCase();
  if (/\bred\b/.test(lower) || lower.includes("team red")) return TEAM_RED;
  if (/\bblue\b/.test(lower) || lower.includes("team blue")) return TEAM_BLUE;
  if (lower.includes("dynamic") || lower.includes("team alliance")) {
    return TEAM_RED;
  }
  if (lower.includes("innovation") || lower.includes("excellence")) {
    return TEAM_BLUE;
  }
  return null;
}
