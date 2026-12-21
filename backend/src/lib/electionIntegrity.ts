import type { ElectionStatus } from "@prisma/client";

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
  if (from === to) return null;
  if (published && (to === "draft" || to === "open")) {
    return "Published elections cannot return to draft or open";
  }
  if (from === "closed" && to === "draft") {
    return "Closed elections cannot return to draft";
  }
  if (from === "open" && to === "draft") {
    return "Open elections cannot return to draft";
  }
  if (from === "draft" && to === "closed") {
    return "Draft elections must be opened before they can be closed";
  }
  if (
    (from === "draft" && to === "open") ||
    (from === "open" && to === "closed") ||
    (from === "closed" && to === "open")
  ) {
    return null;
  }
  return `Unsupported election status transition ${from} → ${to}`;
}
