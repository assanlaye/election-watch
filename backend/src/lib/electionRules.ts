import { normalizeFacultyName } from "@/marble-admin/admin/faculty";

/** Shared camp slate for non-ITCA associations (ECOMANSA / SoSHSA). */
export const ASSOCIATION_PARTIES = ["Team Red", "Team Blue"] as const;

/** ITCA default camps. */
export const ITCA_DEFAULT_PARTIES = [
  "Team Dynamic",
  "Innovation and Excellence",
] as const;

export const UTGSU_PARTIES = ["Alliance", "Coalition"] as const;

/**
 * Independent party camps (one candidate each). Display names are
 * "Independent" or "Independent · Teal" / "Independent (2)", etc.
 */
export const INDEPENDENT_PARTY = "Independent";

export function isIndependentParty(party: string | null | undefined) {
  const n = (party || "").trim().toLowerCase();
  if (!n) return false;
  if (n === "independent") return true;
  return (
    n.startsWith("independent ·") ||
    n.startsWith("independent (") ||
    n.startsWith("independent-")
  );
}

/** Seats that exist in UTGSU but are not contested in ITCA-style associations. */
export const ASSOCIATION_EXCLUDED_POSITIONS = [
  "Welfare & Culture Minister",
  "Agriculture & Environment Minister",
  "Justice Minister",
] as const;

/** Seats contested in ITCA-style associations only (not UTGSU). */
export const ASSOCIATION_EXTRA_POSITIONS = ["Project Director"] as const;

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

const ASSOCIATION_EXCLUDED_SET = new Set(
  ASSOCIATION_EXCLUDED_POSITIONS.map((p) => p.trim().toLowerCase()),
);
const ASSOCIATION_EXTRA_SET = new Set(
  ASSOCIATION_EXTRA_POSITIONS.map((p) => p.trim().toLowerCase()),
);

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
    parties: ASSOCIATION_PARTIES,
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
  if (isIndependentParty(partyName)) return false;
  const key = partyName.trim().toLowerCase();
  if (!key) return false;
  if (isUtgsuElection(election)) {
    return (
      key === "team red" ||
      key === "team blue" ||
      key === "team dynamic" ||
      key === "innovation and excellence" ||
      key === "innovation and excellence team" ||
      key === "team alliance"
    );
  }
  // ITCA only uses Team Dynamic / Innovation and Excellence — never Red/Blue.
  if (isItcaElection(election)) {
    return (
      key === "alliance" ||
      key === "coalition" ||
      key === "team red" ||
      key === "team blue"
    );
  }
  // Other associations: Alliance/Coalition + ITCA-only camps must never appear.
  return (
    key === "alliance" ||
    key === "coalition" ||
    key === "team dynamic" ||
    key === "innovation and excellence" ||
    key === "innovation and excellence team"
  );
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
    ipro: "Information & Communications Minister",
    "gender & health": "Gender & Health Minister",
    "gender & health minister": "Gender & Health Minister",
    "welfare & logistics": "Welfare & Logistics Minister",
    "welfare and logistics": "Welfare & Logistics Minister",
    "welfare & logistics minister": "Welfare & Logistics Minister",
  };
  return aliases[key] ?? raw;
}

export function positionsMatch(a: string, b: string): boolean {
  return (
    canonicalizePosition(a).toLowerCase() ===
    canonicalizePosition(b).toLowerCase()
  );
}

export function isPositionAllowedForElection(
  election: ElectionRef,
  position: string,
) {
  const key = canonicalizePosition(position).toLowerCase();
  const config = associationConfigFor(election);
  if (config) {
    return !ASSOCIATION_EXCLUDED_SET.has(key);
  }
  // UTGSU (and other non-association): association-only seats are not available.
  return !ASSOCIATION_EXTRA_SET.has(key);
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
  if (isUtgsuElection(election)) return [...UTGSU_PARTIES];
  const config = associationConfigFor(election);
  // Non-UTGSU uses association config parties (ITCA: Dynamic/IE; others: Red/Blue).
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
