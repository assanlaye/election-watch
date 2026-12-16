/**
 * Legacy escape hatch: any signed-in verified @utg.edu.gm may vote even when
 * an election still has requiresEligibleVoters=true. Keep false so roster gating
 * is the source of truth for open elections.
 */
export const TEMP_ALLOW_ANY_UTG_EMAIL = false;

export function electionRequiresEligibleVoters(election: {
  requiresEligibleVoters: boolean;
}): boolean {
  if (TEMP_ALLOW_ANY_UTG_EMAIL) return false;
  return election.requiresEligibleVoters;
}

/** Candidates / roster / schedule may change only while the election is draft. */
export function electionAllowsCandidateMutations(election: {
  status: string;
}): boolean {
  return election.status === "draft";
}

/** True when draft-only fields (roster, closesAt, parties, candidates) may change. */
export function electionAllowsDraftSetupMutations(election: {
  status: string;
}): boolean {
  return election.status === "draft";
}
