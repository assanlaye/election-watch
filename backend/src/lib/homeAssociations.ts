/**
 * Home association → UTGSU campus polling station.
 * Keep in sync with app/src/constants/homeAssociations.ts.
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

/** Canonical association spellings (for migrate / display). */
export const HOME_ASSOCIATION_CODES = [
  "LSA",
  "ITCA",
  "SSA",
  "SoSHSA",
  "AESSA",
  "ECOMANSA",
  "AESA",
  "EDUSA",
  "JSA",
  "SAPEH",
  "UNIGAMSA",
  "UTG-NSA",
] as const;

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

export function normalizeHomeAssociationCode(
  homeUnit: string | null | undefined,
): string | null {
  const raw = (homeUnit || "").trim();
  if (!raw) return null;
  const upper = raw.toUpperCase();
  for (const code of HOME_ASSOCIATION_CODES) {
    if (code.toUpperCase() === upper) return code;
  }
  if (upper === "SOSHSA") return "SoSHSA";
  return null;
}

/**
 * ITCA program → PollingStation.name (keep in sync with app constants).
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
