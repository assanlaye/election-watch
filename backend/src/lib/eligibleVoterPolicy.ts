/**
 * TEMPORARY: any signed-in account with a verified @utg.edu.gm address may vote.
 * The IEC eligible-voter list is not checked while this is true.
 *
 * To restore the roster, set this to false. Casting and the eligibility
 * endpoint then follow `election.requiresEligibleVoters` again.
 */
export const TEMP_ALLOW_ANY_UTG_EMAIL = true;

export function electionRequiresEligibleVoters(election: {
  requiresEligibleVoters: boolean;
}): boolean {
  if (TEMP_ALLOW_ANY_UTG_EMAIL) return false;
  return election.requiresEligibleVoters;
}

/** Testing: allow add/edit/delete candidates even when voting is open/closed. */
export function electionAllowsCandidateMutations(_election: {
  status: string;
}): boolean {
  return true;
}
