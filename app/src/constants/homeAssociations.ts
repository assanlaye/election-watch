/**
 * Faculty / school home associations.
 * Choosing one sets the voter's home unit: they may cast in that
 * subassociation election and UTGSU only.
 * Order matches ALL_FACULTIES (Law → Medicine).
 */
export const HOME_ASSOCIATIONS = [
  { code: "LSA", label: "LSA" },
  { code: "ITCA", label: "ITCA" },
  { code: "SoSHSA", label: "SoSHSA" },
  { code: "AESSA", label: "AESSA" },
  { code: "ECOMANSA", label: "ECOMANSA" },
  { code: "AESA", label: "AESA" },
  { code: "EDUSA", label: "EDUSA" },
  { code: "JSA", label: "JSA" },
  { code: "UNIGAMSA", label: "UNIGAMSA" },
] as const;

export type HomeAssociationCode = (typeof HOME_ASSOCIATIONS)[number]["code"];
