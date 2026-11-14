/**
 * TESTING BRANCH (`testing/no-eligible-voter-enforcement`):
 * IEC eligible-voter roster is optional for QA — anyone who can sign in
 * can cast when voting is open, without an uploaded mat list.
 *
 * Production (`main`) uses `election.requiresEligibleVoters` as stored.
 * Do not merge this file's always-false behavior into main without review.
 */
export function electionRequiresEligibleVoters(_election: {
  requiresEligibleVoters: boolean;
}): boolean {
  return false;
}
