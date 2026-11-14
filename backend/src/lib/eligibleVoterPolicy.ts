/**
 * TESTING BRANCH (`testing/no-eligible-voter-enforcement`):
 * Relaxed gates for QA. Do not merge into `main` without review.
 *
 * Production (`main`) keeps:
 * - `election.requiresEligibleVoters` as stored in the DB
 * - candidate roster edits typically only while draft (if/when enforced)
 */

export function electionRequiresEligibleVoters(_election: {
  requiresEligibleVoters: boolean;
}): boolean {
  return false;
}

/** Testing: allow add/edit/delete candidates even when voting is open/closed. */
export function electionAllowsCandidateMutations(_election: {
  status: string;
}): boolean {
  return true;
}
