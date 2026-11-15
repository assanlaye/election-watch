const POSITION_RANK: Record<string, number> = {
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

/** Seats contested in UTGSU but not in ITCA. */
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

export function isItcaUnion(union: string | null | undefined) {
  return (union || "").trim().toUpperCase() === "ITCA";
}

export function isPositionAllowedForUnion(
  union: string | null | undefined,
  position: string,
) {
  const key = canonicalizePosition(position).toLowerCase();
  if (isItcaUnion(union)) {
    return !ITCA_EXCLUDED_POSITION_SET.has(key);
  }
  return !ITCA_EXTRA_POSITION_SET.has(key);
}

export function filterPositionsForUnion(
  union: string | null | undefined,
  positions: readonly string[],
) {
  const base = positions.filter((p) => isPositionAllowedForUnion(union, p));
  if (!isItcaUnion(union)) return base;
  const extras = ITCA_EXTRA_POSITIONS.filter(
    (p) => !base.some((b) => b.trim().toLowerCase() === p.trim().toLowerCase()),
  );
  return [...base, ...extras];
}
