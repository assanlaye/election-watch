/** Associations whose admins choose between all their students and a roster. */
const ROSTER_CHOICE_TYPES = new Set(["ITCA", "ECOMANSA", "SOSHSA"]);

/**
 * True when "All association students" may be chosen for this election.
 * Never for UTGSU, which always needs a roster.
 */
export function electionOffersRosterChoice(election: {
  type?: string | null;
  title?: string | null;
}): boolean {
  const type = (election.type || election.title || "").trim().toUpperCase();
  return ROSTER_CHOICE_TYPES.has(type);
}

export function electionRequiresEligibleVoters(election: {
  requiresEligibleVoters: boolean;
}): boolean {
  return election.requiresEligibleVoters;
}

/** Open to every student of the association, without a roster. */
export function electionOpenToAssociation(election: {
  type?: string | null;
  title?: string | null;
  requiresEligibleVoters: boolean;
}): boolean {
  return (
    electionOffersRosterChoice(election) &&
    !electionRequiresEligibleVoters(election)
  );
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
