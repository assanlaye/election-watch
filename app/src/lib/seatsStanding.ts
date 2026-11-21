import type { Candidate } from "@/data/types";
import { getPositionRank, positionsMatch } from "@/lib/positions";

export type SeatWinner = {
  candidate: Candidate;
  position: string;
  votes: number;
};

export type SeatsStanding = {
  contested: number;
  byParty: Record<string, number>;
  /** Unique vote leaders per contested seat (ties omitted). */
  winners: SeatWinner[];
};

/**
 * Count seats each party uniquely leads (or has won).
 * Contested = positions with at least one non-Independent candidate.
 * Ties for first award no seat; Independent leaders are skipped.
 */
export function computeSeatsStanding(
  candidates: Candidate[],
): SeatsStanding {
  const byPosition = new Map<string, Candidate[]>();
  for (const c of candidates) {
    const key = c.position.trim();
    if (!key) continue;
    let bucketKey = key;
    for (const existing of byPosition.keys()) {
      if (positionsMatch(existing, key)) {
        bucketKey = existing;
        break;
      }
    }
    const list = byPosition.get(bucketKey) ?? [];
    list.push(c);
    byPosition.set(bucketKey, list);
  }

  const byParty: Record<string, number> = {};
  const winners: SeatWinner[] = [];
  let contested = 0;

  for (const [position, peers] of byPosition.entries()) {
    const nonIndependent = peers.filter(
      (c) => (c.party || "").trim() && c.party !== "Independent",
    );
    if (nonIndependent.length === 0) continue;
    contested += 1;

    // Sole unopposed candidate wins the seat without a vote contest.
    const unopposedOnly = peers.filter((c) => c.unopposed);
    if (
      unopposedOnly.length === 1 &&
      peers.every((c) => c.unopposed || c.id === unopposedOnly[0]!.id)
    ) {
      const leader = unopposedOnly[0]!;
      const party = (leader.party || "").trim();
      if (party && party !== "Independent") {
        byParty[party] = (byParty[party] || 0) + 1;
        winners.push({
          candidate: leader,
          position,
          votes: leader.votes,
        });
      }
      continue;
    }

    let bestVotes = -1;
    for (const c of peers) {
      if (c.unopposed) continue;
      if (c.votes > bestVotes) bestVotes = c.votes;
    }
    if (bestVotes < 0) continue;

    const leaders = peers.filter(
      (c) => !c.unopposed && c.votes === bestVotes,
    );
    if (leaders.length !== 1) continue;

    const leader = leaders[0]!;
    const party = (leader.party || "").trim();
    if (!party || party === "Independent") continue;
    byParty[party] = (byParty[party] || 0) + 1;
    winners.push({
      candidate: leader,
      position,
      votes: leader.votes,
    });
  }

  winners.sort(
    (a, b) =>
      getPositionRank(a.position) - getPositionRank(b.position) ||
      b.votes - a.votes,
  );

  return { contested, byParty, winners };
}

export function winnersForParty(
  standing: SeatsStanding,
  partyName: string,
): SeatWinner[] {
  const want = partyName.trim().toLowerCase();
  return standing.winners.filter(
    (w) => (w.candidate.party || "").trim().toLowerCase() === want,
  );
}
