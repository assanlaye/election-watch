export function electionRequiresEligibleVoters(election: {
  requiresEligibleVoters: boolean;
}): boolean {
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
