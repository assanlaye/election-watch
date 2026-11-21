/**
 * Dense-UI labels for party chips (candidate cards, etc.).
 * Full legal names stay on party/detail screens.
 */
const PARTY_CHIP_LABEL: Record<string, string> = {
  "innovation and excellence": "Excellence",
  "innovation and excellence team": "Excellence",
};

export function getPartyChipLabel(
  party: string | null | undefined,
): string {
  const raw = (party || "").trim();
  if (!raw) return "Independent";
  const short = PARTY_CHIP_LABEL[raw.toLowerCase()];
  return short ?? raw;
}
