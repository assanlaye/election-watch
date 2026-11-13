/** Canonical year-of-study labels shown in the student app. */
const YEAR_LEVEL_MAP: Record<string, string> = {
  "level 200": "2nd year",
  "level 300": "3rd year",
  "level 400": "4th year",
  "year 2": "2nd year",
  "year 3": "3rd year",
  "year 4": "4th year",
  "2nd year": "2nd year",
  "3rd year": "3rd year",
  "4th year": "4th year",
};

/** Map legacy "Level 200" style values to "2nd year" / "3rd year" / "4th year". */
export function formatYearLevel(value: string | null | undefined): string {
  const raw = (value || "").trim();
  if (!raw) return "";
  return YEAR_LEVEL_MAP[raw.toLowerCase()] ?? raw;
}
