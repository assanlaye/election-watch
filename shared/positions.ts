export const POSITION_RANK: Record<string, number> = {
  President: 1,
  Presidents: 1,
  "Vice President": 2,
  "Vice Presidents": 2,
  "Vice-President": 2,
  "Secretary General": 3,
  "Project Director": 4,
  "Education & Research Minister": 5,
  "Finance Minister": 6,
  "Welfare & Culture Minister": 7,
  "Information & Communications Minister": 8,
  "Information & Communications Ministers": 8,
  "Gender & Health": 9,
  "Gender & Health Minister": 9,
  "Agriculture & Environment Minister": 10,
  "Auditor General": 11,
  "Technical & Logistics Minister": 12,
  "Technical & Logistic Minister": 12,
  "Sports Minister": 13,
  "Justice Minister": 14,
};

/** Seats contested in UTGSU but not in ITCA/ECOMANSA-style associations. */
export const ASSOCIATION_EXCLUDED_POSITIONS = [
  "Welfare & Culture Minister",
  "Agriculture & Environment Minister",
  "Justice Minister",
] as const;

/** Seats contested in ITCA/ECOMANSA-style associations only (not UTGSU). */
export const ASSOCIATION_EXTRA_POSITIONS = ["Project Director"] as const;

/** @deprecated Prefer ASSOCIATION_* */
export const ITCA_EXCLUDED_POSITIONS = ASSOCIATION_EXCLUDED_POSITIONS;
/** @deprecated Prefer ASSOCIATION_* */
export const ITCA_EXTRA_POSITIONS = ASSOCIATION_EXTRA_POSITIONS;

const ASSOCIATION_EXCLUDED_SET = new Set(
  ASSOCIATION_EXCLUDED_POSITIONS.map((p) => p.trim().toLowerCase()),
);

const ASSOCIATION_EXTRA_SET = new Set(
  ASSOCIATION_EXTRA_POSITIONS.map((p) => p.trim().toLowerCase()),
);

/** Unions that use the association seat set. */
const ASSOCIATION_UNIONS = new Set(["ITCA", "ECOMANSA", "SOSHSA"]);

export const getPositionRank = (position: string) =>
  POSITION_RANK[position] ??
  POSITION_RANK[canonicalizePosition(position)] ??
  999;

/** Collapse common admin typos so ballot seats still match DB labels. */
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

export function isAssociationUnion(union: string | null | undefined) {
  return ASSOCIATION_UNIONS.has((union || "").trim().toUpperCase());
}

export function isItcaUnion(union: string | null | undefined) {
  return (union || "").trim().toUpperCase() === "ITCA";
}

export function isEcomansaUnion(union: string | null | undefined) {
  return (union || "").trim().toUpperCase() === "ECOMANSA";
}

export function isSoshsaUnion(union: string | null | undefined) {
  return (union || "").trim().toUpperCase() === "SOSHSA";
}

export function isPositionAllowedForUnion(
  union: string | null | undefined,
  position: string,
) {
  const key = canonicalizePosition(position).toLowerCase();
  if (isAssociationUnion(union)) {
    return !ASSOCIATION_EXCLUDED_SET.has(key);
  }
  return !ASSOCIATION_EXTRA_SET.has(key);
}

export function filterPositionsForUnion(
  union: string | null | undefined,
  positions: readonly string[],
) {
  const base = positions.filter((p) => isPositionAllowedForUnion(union, p));
  if (!isAssociationUnion(union)) return base;
  const extras = ASSOCIATION_EXTRA_POSITIONS.filter(
    (p) => !base.some((b) => b.trim().toLowerCase() === p.trim().toLowerCase()),
  );
  return [...base, ...extras];
}

export function shortPosition(position: string) {
  return position
    .replace(" Minister", "")
    .replace("Information & Communications", "Info & Comms")
    .replace("Agriculture & Environment", "Agri & Env")
    .replace("Education & Research", "Edu & Research")
    .replace("Welfare & Culture", "Welfare")
    .replace("Technical & Logistics", "Tech & Logistics")
    .replace("Gender & Health", "Gender");
}

export function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
}
