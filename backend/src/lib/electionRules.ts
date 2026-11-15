import { normalizeFacultyName } from "@/marble-admin/admin/faculty";

/** Only SITC students may contest ITCA elections. */
export const ITCA_ALLOWED_FACULTY =
  "School of Information, Technology & Communications";

export const ITCA_PARTIES = ["Team Red", "Team Blue"] as const;

export const UTGSU_PARTIES = ["Alliance", "Coalition"] as const;

/** Seats that exist in UTGSU but are not contested in ITCA. */
export const ITCA_EXCLUDED_POSITIONS = [
  "Welfare & Culture Minister",
  "Agriculture & Environment Minister",
  "Justice Minister",
] as const;

/** Seats contested in ITCA only (not UTGSU). */
export const ITCA_EXTRA_POSITIONS = ["Project Director"] as const;

const ITCA_EXCLUDED_POSITION_SET = new Set<string>(
  ITCA_EXCLUDED_POSITIONS.map((p) => p.trim().toLowerCase()),
);

const ITCA_EXTRA_POSITION_SET = new Set<string>(
  ITCA_EXTRA_POSITIONS.map((p) => p.trim().toLowerCase()),
);

/** Collapse common admin typos so ballot seats match the POSITIONS catalog. */
export function canonicalizePosition(position: string): string {
  const raw = position.trim().replace(/\s+/g, " ");
  const key = raw.toLowerCase();
  const aliases: Record<string, string> = {
    "technical & logistic minister": "Technical & Logistics Minister",
    "technical and logistic minister": "Technical & Logistics Minister",
    "technical & logistics minister": "Technical & Logistics Minister",
    "technical and logistics minister": "Technical & Logistics Minister",
    "information & communication minister":
      "Information & Communications Minister",
    "information and communications minister":
      "Information & Communications Minister",
    "gender & health": "Gender & Health Minister",
  };
  return aliases[key] ?? raw;
}

export function positionsMatch(a: string, b: string): boolean {
  return (
    canonicalizePosition(a).toLowerCase() ===
    canonicalizePosition(b).toLowerCase()
  );
}

export function isItcaElection(election: {
  type?: string | null;
  title?: string | null;
}) {
  const type = (election.type || "").trim().toUpperCase();
  const title = (election.title || "").trim().toUpperCase();
  return type === "ITCA" || title === "ITCA";
}

export function isPositionAllowedForElection(
  election: { type?: string | null; title?: string | null },
  position: string,
) {
  const key = canonicalizePosition(position).toLowerCase();
  if (isItcaElection(election)) {
    return !ITCA_EXCLUDED_POSITION_SET.has(key);
  }
  // UTGSU (and other non-ITCA): ITCA-only seats are not available.
  return !ITCA_EXTRA_POSITION_SET.has(key);
}

export function positionsForElection(
  election: { type?: string | null; title?: string | null },
  allPositions: readonly string[],
) {
  const base = allPositions.filter((p) =>
    isPositionAllowedForElection(election, p),
  );
  if (!isItcaElection(election)) return base;
  const extras = ITCA_EXTRA_POSITIONS.filter(
    (p) => !base.some((b) => b.trim().toLowerCase() === p.trim().toLowerCase()),
  );
  return [...base, ...extras];
}

export function resolvePositionForElection(
  election: { type?: string | null; title?: string | null },
  positionInput: string | null | undefined,
): { position: string; error?: string } {
  const position = canonicalizePosition(positionInput || "");
  if (!position) {
    return { position: "", error: "Position is required." };
  }
  if (!isPositionAllowedForElection(election, position)) {
    return {
      position,
      error: isItcaElection(election)
        ? `${position} is not a contested seat in ITCA elections.`
        : `${position} is only available in ITCA elections.`,
    };
  }
  return { position };
}

export function partiesForElection(election: {
  type?: string | null;
  title?: string | null;
}): string[] {
  return isItcaElection(election)
    ? [...ITCA_PARTIES]
    : [...UTGSU_PARTIES];
}

export function facultiesForElection(election: {
  type?: string | null;
  title?: string | null;
}) {
  if (isItcaElection(election)) return [ITCA_ALLOWED_FACULTY];
  return null; // null = all faculties allowed
}

function isSitcFacultyName(faculty: string): boolean {
  const normalized = normalizeFacultyName(faculty.trim());
  if (!normalized) return false;
  if (normalized === ITCA_ALLOWED_FACULTY) return true;
  const lower = normalized.toLowerCase();
  if (lower === "sitc") return true;
  return (
    lower.includes("information") &&
    (lower.includes("technology") || lower.includes("communication"))
  );
}

/**
 * Returns an error message if faculty is invalid for this election, else null.
 * Also returns the normalized faculty that should be stored.
 */
export function resolveFacultyForElection(
  election: { type?: string | null; title?: string | null },
  facultyInput: string | null | undefined,
): { faculty: string; error?: string } {
  const raw = (facultyInput || "").trim();
  if (isItcaElection(election)) {
    if (raw && !isSitcFacultyName(raw)) {
      return {
        faculty: ITCA_ALLOWED_FACULTY,
        error:
          "ITCA candidates must belong to School of Information, Technology & Communications. No other school may contest.",
      };
    }
    return { faculty: ITCA_ALLOWED_FACULTY };
  }
  return { faculty: normalizeFacultyName(raw) };
}
