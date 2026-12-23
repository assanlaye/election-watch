import { normalizeFacultyName } from "@/marble-admin/admin/faculty";
import {
  ASSOCIATION_EXTRA_POSITIONS,
  ASSOCIATION_EXCLUDED_POSITIONS,
  canonicalizePosition,
  isPositionAllowedForUnion,
  positionsMatch,
} from "../../../shared/positions";
import {
  ASSOCIATION_PARTIES,
  ECOMANSA_PARTIES,
  INDEPENDENT_PARTY,
  ITCA_DEFAULT_PARTIES,
  UTGSU_PARTIES,
  isForeignPartyName,
  isIndependentParty,
} from "../../../shared/partyRules";

export {
  ASSOCIATION_EXTRA_POSITIONS,
  ASSOCIATION_EXCLUDED_POSITIONS,
  canonicalizePosition,
  positionsMatch,
};
export {
  ASSOCIATION_PARTIES,
  INDEPENDENT_PARTY,
  ITCA_DEFAULT_PARTIES,
  UTGSU_PARTIES,
  isIndependentParty,
};

/** @deprecated Prefer ASSOCIATION_* — kept for existing ITCA imports. */
export const ITCA_ALLOWED_FACULTY =
  "School of Information, Technology & Communications";
/** @deprecated Prefer ITCA_DEFAULT_PARTIES */
export const ITCA_PARTIES = ITCA_DEFAULT_PARTIES;
/** @deprecated Prefer ASSOCIATION_EXCLUDED_POSITIONS */
export const ITCA_EXCLUDED_POSITIONS = ASSOCIATION_EXCLUDED_POSITIONS;
/** @deprecated Prefer ASSOCIATION_EXTRA_POSITIONS */
export const ITCA_EXTRA_POSITIONS = ASSOCIATION_EXTRA_POSITIONS;

export const ECOMANSA_ALLOWED_FACULTY =
  "School of Business & Public Administration";

/** SoSHSA — School of Medicine & Allied Health Sciences. */
export const SOSHSA_ALLOWED_FACULTY =
  "School of Medicine & Allied Health Sciences";

type AssociationConfig = {
  code: string;
  allowedFaculty: string;
  parties: readonly string[];
  excludedPositions: readonly string[];
  extraPositions: readonly string[];
  /** Loose faculty match for admin typos / acronyms. */
  facultyMatches: (normalizedFaculty: string) => boolean;
};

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

function isSbpaFacultyName(faculty: string): boolean {
  const normalized = normalizeFacultyName(faculty.trim());
  if (!normalized) return false;
  if (normalized === ECOMANSA_ALLOWED_FACULTY) return true;
  const lower = normalized.toLowerCase();
  if (lower === "sbpa") return true;
  return (
    lower.includes("business") &&
    (lower.includes("public administration") || lower.includes("administration"))
  );
}

function isSmahFacultyName(faculty: string): boolean {
  const normalized = normalizeFacultyName(faculty.trim());
  if (!normalized) return false;
  if (normalized === SOSHSA_ALLOWED_FACULTY) return true;
  const lower = normalized.toLowerCase();
  if (lower === "smah" || lower === "soshsa") return true;
  return (
    lower.includes("medicine") ||
    (lower.includes("allied") && lower.includes("health")) ||
    (lower.includes("health") && lower.includes("science"))
  );
}

const ASSOCIATION_CONFIGS: Record<string, AssociationConfig> = {
  ITCA: {
    code: "ITCA",
    allowedFaculty: ITCA_ALLOWED_FACULTY,
    parties: ITCA_DEFAULT_PARTIES,
    excludedPositions: ASSOCIATION_EXCLUDED_POSITIONS,
    extraPositions: ASSOCIATION_EXTRA_POSITIONS,
    facultyMatches: isSitcFacultyName,
  },
  ECOMANSA: {
    code: "ECOMANSA",
    allowedFaculty: ECOMANSA_ALLOWED_FACULTY,
    parties: ECOMANSA_PARTIES,
    excludedPositions: ASSOCIATION_EXCLUDED_POSITIONS,
    extraPositions: ASSOCIATION_EXTRA_POSITIONS,
    facultyMatches: isSbpaFacultyName,
  },
  SOSHSA: {
    code: "SoSHSA",
    allowedFaculty: SOSHSA_ALLOWED_FACULTY,
    parties: ASSOCIATION_PARTIES,
    excludedPositions: ASSOCIATION_EXCLUDED_POSITIONS,
    extraPositions: ASSOCIATION_EXTRA_POSITIONS,
    facultyMatches: isSmahFacultyName,
  },
};

export type ElectionRef = {
  type?: string | null;
  title?: string | null;
};

function electionCode(election: ElectionRef): string {
  const type = (election.type || "").trim().toUpperCase();
  if (type && ASSOCIATION_CONFIGS[type]) return type;
  const title = (election.title || "").trim().toUpperCase();
  if (title && ASSOCIATION_CONFIGS[title]) return title;
  return type || title || "";
}

/** Config for ITCA / ECOMANSA / SoSHSA-style associations; null for UTGSU. */
export function associationConfigFor(
  election: ElectionRef,
): AssociationConfig | null {
  const code = electionCode(election);
  return ASSOCIATION_CONFIGS[code] ?? null;
}

export function isAssociationElection(election: ElectionRef): boolean {
  return associationConfigFor(election) != null;
}

/** UTGSU only — Alliance / Coalition live exclusively here. */
export function isUtgsuElection(election: ElectionRef): boolean {
  const code = (election.type || election.title || "").trim().toUpperCase();
  return code === "UTGSU";
}

/**
 * True when a camp/party name belongs to the other election family
 * (e.g. Alliance on SoSHSA, or Team Red on UTGSU). Independents are never foreign.
 */
export function isForeignPartyCamp(
  election: ElectionRef,
  partyName: string,
): boolean {
  return isForeignPartyName(election.type || election.title, partyName);
}

export function isItcaElection(election: ElectionRef) {
  return electionCode(election) === "ITCA";
}

export function isEcomansaElection(election: ElectionRef) {
  return electionCode(election) === "ECOMANSA";
}

export function isSoshsaElection(election: ElectionRef) {
  return electionCode(election) === "SOSHSA";
}

export function isPositionAllowedForElection(
  election: ElectionRef,
  position: string,
) {
  return isPositionAllowedForUnion(election.type || election.title, position);
}

export function positionsForElection(
  election: ElectionRef,
  allPositions: readonly string[],
) {
  const base = allPositions
    .map((p) => canonicalizePosition(p))
    .filter((p) => isPositionAllowedForElection(election, p));
  // De-dupe after alias collapse (e.g. Logistic → Logistics).
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const p of base) {
    const key = p.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }
  const config = associationConfigFor(election);
  if (!config) return unique;
  const extras = config.extraPositions
    .map((p) => canonicalizePosition(p))
    .filter(
      (p) => !unique.some((b) => b.trim().toLowerCase() === p.trim().toLowerCase()),
    );
  return [...unique, ...extras];
}

export function resolvePositionForElection(
  election: ElectionRef,
  positionInput: string | null | undefined,
): { position: string; error?: string } {
  const position = canonicalizePosition(positionInput || "");
  if (!position) {
    return { position: "", error: "Position is required." };
  }
  if (!isPositionAllowedForElection(election, position)) {
    const config = associationConfigFor(election);
    return {
      position,
      error: config
        ? `${position} is not a contested seat in ${config.code} elections.`
        : `${position} is only available in association elections (ITCA / ECOMANSA / SoSHSA).`,
    };
  }
  return { position };
}

export function partiesForElection(election: ElectionRef): string[] {
  const code = electionCode(election);
  // No election selected yet — do not invent a party family (avoids a flash
  // of the wrong slate before the real election loads).
  if (!code) return [];
  if (isUtgsuElection(election)) return [...UTGSU_PARTIES];
  const config = associationConfigFor(election);
  // Non-UTGSU uses association config parties (ITCA: Dynamic/IE; ECOMANSA: Competences/Salvation; others: Red/Blue).
  return config ? [...config.parties] : [...ASSOCIATION_PARTIES];
}

export function facultiesForElection(election: ElectionRef) {
  const config = associationConfigFor(election);
  if (config) return [config.allowedFaculty];
  return null; // null = all faculties allowed
}

/**
 * Returns an error message if faculty is invalid for this election, else null.
 * Also returns the normalized faculty that should be stored.
 */
export function resolveFacultyForElection(
  election: ElectionRef,
  facultyInput: string | null | undefined,
): { faculty: string; error?: string } {
  const raw = (facultyInput || "").trim();
  const config = associationConfigFor(election);
  if (config) {
    if (raw && !config.facultyMatches(raw)) {
      return {
        faculty: config.allowedFaculty,
        error: `${config.code} candidates must belong to ${config.allowedFaculty}. No other school may contest.`,
      };
    }
    return { faculty: config.allowedFaculty };
  }
  return { faculty: normalizeFacultyName(raw) };
}
