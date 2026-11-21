/**
 * Keep UTGSU and association election families isolated on the client.
 * Alliance/Coalition = UTGSU only. Association slates (Team Red/Blue,
 * Team Dynamic / Innovation and Excellence) stay off UTGSU.
 */

export function isUtgsuUnion(union: string | null | undefined): boolean {
  return (union || "").trim().toUpperCase() === "UTGSU";
}

export function isIndependentPartyName(name: string | null | undefined): boolean {
  const key = (name || "").trim().toLowerCase();
  return key === "independent" || key.startsWith("independent ");
}

/** True when a party/camp belongs to the other election family. */
export function isForeignPartyForUnion(
  union: string | null | undefined,
  partyName: string | null | undefined,
): boolean {
  if (isIndependentPartyName(partyName)) return false;
  const key = (partyName || "").trim().toLowerCase();
  if (!key) return false;
  if (isUtgsuUnion(union)) {
    return (
      key === "team red" ||
      key === "team blue" ||
      key === "team dynamic" ||
      key === "innovation and excellence" ||
      key === "innovation and excellence team" ||
      key === "team alliance"
    );
  }
  return key === "alliance" || key === "coalition";
}

export function filterCampsForUnion<T extends { name: string }>(
  union: string | null | undefined,
  camps: T[],
): T[] {
  return camps.filter((c) => !isForeignPartyForUnion(union, c.name));
}

export function filterCandidatesForUnion<
  T extends { party?: string | null; position?: string },
>(union: string | null | undefined, candidates: T[]): T[] {
  return candidates.filter(
    (c) => !isForeignPartyForUnion(union, c.party || ""),
  );
}
