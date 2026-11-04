/** Student unions — same set as the mobile home dropdown. */
export const ELECTION_TYPES = [
  "UTGSU",
  "AESSA",
  "AESA",
  "ECOMANSA",
  "EDUSA",
  "ITCA",
  "JSA",
  "LSA",
  "SoSHSA",
  "SAPEH",
  "UTG-DA",
  "UNIGAMSA",
  "UTG-NSA",
  "FoUTG",
] as const;

export type ElectionType = (typeof ELECTION_TYPES)[number];
