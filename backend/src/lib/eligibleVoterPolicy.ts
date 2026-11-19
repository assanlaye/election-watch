/**
 * Legacy escape hatch: any signed-in verified @utg.edu.gm may vote even when
 * an election still has requiresEligibleVoters=true. Prefer leaving elections
 * ungated (false) like ITCA — app signups bump registeredVoters.
 */
export const TEMP_ALLOW_ANY_UTG_EMAIL = false;

export function electionRequiresEligibleVoters(election: {
  requiresEligibleVoters: boolean;
}): boolean {
  if (TEMP_ALLOW_ANY_UTG_EMAIL) return false;
  return election.requiresEligibleVoters;
}

/** Candidates may only be added/edited/deleted while the election is draft. */
export function electionAllowsCandidateMutations(election: {
  status: string;
}): boolean {
  return election.status === "draft";
}
