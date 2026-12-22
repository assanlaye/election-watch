import type { ElectionStatus } from "@prisma/client";
export { effectiveElectionStatus } from "../../../shared/access";

export function ballotResetAllowed() {
  if (process.env.NODE_ENV === "production") return false;
  return process.env.ALLOW_ELECTION_BALLOT_RESET === "1";
}

export function publishedResultsLocked(election: {
  resultsPublishedAt: Date | string | null;
}) {
  return Boolean(election.resultsPublishedAt);
}

export function electionConfirmationLabel(election: {
  title: string;
  year: string;
}) {
  return `${election.title.trim()} ${election.year.trim()}`.trim();
}

export function electionConfirmationMatches(
  election: { title: string; year: string },
  confirmation: string | null | undefined,
) {
  return confirmation?.trim() === electionConfirmationLabel(election);
}

export function assertElectionStatusTransition(params: {
  from: ElectionStatus | string;
  to: ElectionStatus | string;
  published: boolean;
}): string | null {
  const { from, to, published } = params;
  if (to === "closed") return "Voting ends automatically at the scheduled time.";
  if (published) return "Published elections cannot change status.";
  if (to === "open" && from === "draft") return null;
  return "Only a draft election can be started. Voting ends at its scheduled time.";
}
