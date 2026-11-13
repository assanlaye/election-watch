import { normalizeFacultyName } from "@/marble-admin/admin/faculty";

/** Only SITC students may contest ITCA elections. */
export const ITCA_ALLOWED_FACULTY =
  "School of Information, Technology & Communications";

export const ITCA_PARTIES = [
  "Team Dynamic",
  "Innovation and Excellence Team",
] as const;

export const UTGSU_PARTIES = ["Alliance", "Coalition"] as const;

export function isItcaElection(election: {
  type?: string | null;
  title?: string | null;
}) {
  const type = (election.type || "").trim().toUpperCase();
  const title = (election.title || "").trim().toUpperCase();
  return type === "ITCA" || title === "ITCA";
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
