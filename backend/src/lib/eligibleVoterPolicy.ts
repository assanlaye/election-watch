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

/**
 * TEMP (testing): allow candidate add/edit/delete while draft OR open.
 * Re-tighten to draft-only before production when asked.
 */
export function electionAllowsCandidateMutations(election: {
  status: string;
}): boolean {
  return election.status === "draft" || election.status === "open";
}
