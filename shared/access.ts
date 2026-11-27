/** Student may cast only for UTGSU and their confirmed home association. */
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

/** Voting stays open until status changes or the stored end time passes. */
export function isVotingWindowOpen(
  status: string | null | undefined,
  closesAt: Date | string | null | undefined,
  nowMs = Date.now(),
): boolean {
  if ((status || "").trim().toLowerCase() !== "open" || !closesAt) return false;
  const end =
    closesAt instanceof Date ? closesAt.getTime() : Date.parse(String(closesAt));
  return Number.isFinite(end) && end > nowMs;
}
