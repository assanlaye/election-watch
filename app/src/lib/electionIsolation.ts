/**
 * Keep UTGSU and association election families isolated on the client.
 * Rules live in shared/partyRules.ts so the API uses the same checks.
 */
export {
  isForeignPartyName as isForeignPartyForUnion,
  isIndependentParty as isIndependentPartyName,
} from "../../../shared/partyRules";

import { isForeignPartyName } from "../../../shared/partyRules";

export function isUtgsuUnion(union: string | null | undefined): boolean {
  return (union || "").trim().toUpperCase() === "UTGSU";
}

export function isItcaUnion(union: string | null | undefined): boolean {
  return (union || "").trim().toUpperCase() === "ITCA";
}

export function filterCampsForUnion<T extends { name: string }>(
  union: string | null | undefined,
  camps: T[],
): T[] {
  return camps.filter((c) => !isForeignPartyName(union, c.name));
}

export function filterCandidatesForUnion<
  T extends { party?: string | null; position?: string },
>(union: string | null | undefined, candidates: T[]): T[] {
  return candidates.filter((c) => !isForeignPartyName(union, c.party || ""));
}
