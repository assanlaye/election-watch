/**
 * Student casting rules — mirrors backend `canCastForElectionType`.
 * Browse/results stay open for every union; Vote is UTGSU + home association only.
 */
export function canCastForElectionType(
  electionType: string | null | undefined,
  homeUnit: string | null | undefined,
): boolean {
  const type = (electionType || "").trim().toUpperCase();
  if (!type) return false;
  if (type === "UTGSU") return true;
  const home = (homeUnit || "").trim().toUpperCase();
  if (!home) return false;
  return type === home;
}
