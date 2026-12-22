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

function deadlineMs(closesAt: Date | string | null | undefined): number {
  return closesAt instanceof Date ? closesAt.getTime() : Date.parse(closesAt ?? "");
}

/** A started election is closed once its saved deadline is reached. */
export function effectiveElectionStatus<T extends string>(
  status: T,
  closesAt: Date | string | null | undefined,
  nowMs = Date.now(),
): T | "closed" {
  return status === "open" && deadlineMs(closesAt) <= nowMs ? "closed" : status;
}

/** Voting requires an open election and a valid future deadline. */
export function isVotingWindowOpen(
  status: string | null | undefined,
  closesAt: Date | string | null | undefined,
  nowMs = Date.now(),
): boolean {
  if ((status || "").trim().toLowerCase() !== "open" || !closesAt) return false;
  const end = deadlineMs(closesAt);
  return Number.isFinite(end) && end > nowMs;
}
