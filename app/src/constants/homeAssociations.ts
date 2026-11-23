/**
 * Faculty / school home associations.
 * Choosing one sets the voter's home unit: they may cast in that
 * subassociation election and UTGSU only.
 *
 * For UTGSU ballots, the DB polling station is the campus school code
 * (see HOME_TO_UTGSU_STATION), not the association code.
 */
export const HOME_ASSOCIATIONS = [
  { code: "LSA", label: "LSA" },
  { code: "ITCA", label: "ITCA" },
  { code: "SSA", label: "SSA" },
  { code: "SoSHSA", label: "SoSHSA" },
  { code: "AESSA", label: "AESSA" },
  { code: "ECOMANSA", label: "ECOMANSA" },
  { code: "AESA", label: "AESA" },
  { code: "EDUSA", label: "EDUSA" },
  { code: "JSA", label: "JSA" },
  { code: "SAPEH", label: "SAPEH" },
  { code: "UNIGAMSA", label: "UNIGAMSA" },
  { code: "UTG-NSA", label: "UTG-NSA" },
] as const;

export type HomeAssociationCode = (typeof HOME_ASSOCIATIONS)[number]["code"];

/**
 * Home association → UTGSU virtual polling station (campus school/faculty code).
 * Keys are uppercase for case-insensitive lookup (SoSHSA → SOSHSA).
 */
export const HOME_TO_UTGSU_STATION: Record<string, string> = {
  LSA: "FL",
  ITCA: "SITC",
  SSA: "SAS",
  SOSHSA: "SAS",
  AESSA: "SAES",
  ECOMANSA: "SBPA",
  AESA: "SAE",
  EDUSA: "SoE",
  JSA: "SJDM",
  SAPEH: "SMAHS",
  UNIGAMSA: "SMAHS",
  "UTG-NSA": "SMAHS",
};

/** Campus station codes used on UTGSU ballots (unique; shared by multiple associations). */
export const UTGSU_CAMPUS_STATIONS = [
  "FL",
  "SITC",
  "SAS",
  "SAES",
  "SBPA",
  "SAE",
  "SoE",
  "SJDM",
  "SMAHS",
] as const;

/** Results faculty filter: campus codes only (not association names). */
export const UTGSU_STATION_FILTER_OPTIONS = [
  { code: "FL", label: "FL" },
  { code: "SITC", label: "SITC" },
  { code: "SAS", label: "SAS" },
  { code: "SAES", label: "SAES" },
  { code: "SBPA", label: "SBPA" },
  { code: "SAE", label: "SAE" },
  { code: "SoE", label: "SoE" },
  { code: "SJDM", label: "SJDM" },
  { code: "SMAHS", label: "SMAHS" },
] as const;

export function normalizeHomeAssociationCode(
  homeUnit: string | null | undefined,
): string | null {
  const raw = (homeUnit || "").trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  // Preserve hyphenated codes (UTG-NSA).
  for (const a of HOME_ASSOCIATIONS) {
    if (a.code.toUpperCase() === upper) return a.code;
  }
  if (upper === "SOSHSA") return "SoSHSA";
  return upper;
}

/** Map onboarding home association → UTGSU campus polling station code. */
export function utgsuStationForHome(
  homeUnit: string | null | undefined,
): string | null {
  const key = (homeUnit || "").trim().toUpperCase();
  if (!key) return null;
  return HOME_TO_UTGSU_STATION[key] ?? null;
}

export function isUtgsuCampusStation(
  stationName: string | null | undefined,
): boolean {
  const want = (stationName || "").trim().toUpperCase();
  if (!want) return false;
  return UTGSU_CAMPUS_STATIONS.some((s) => s.toUpperCase() === want);
}

/**
 * ITCA virtual polling stations = academic program.
 * Stored on Ballot.station (PollingStation.name) for program-level Results filters.
 */
export const ITCA_PROGRAMS = [
  { code: "CS", label: "Computer Science" },
  { code: "IS", label: "Information Systems" },
  { code: "TELECOM", label: "Telecommunications" },
] as const;

export type ItcaProgramCode = (typeof ITCA_PROGRAMS)[number]["code"];

export function normalizeItcaProgram(
  value: string | null | undefined,
): ItcaProgramCode | null {
  const want = (value || "").trim().toUpperCase();
  if (!want) return null;
  const hit = ITCA_PROGRAMS.find((p) => p.code === want);
  return hit?.code ?? null;
}

export function isItcaProgram(value: string | null | undefined): boolean {
  return normalizeItcaProgram(value) != null;
}
