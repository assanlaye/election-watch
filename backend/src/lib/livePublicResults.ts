import { aggregateLiveTallies, publicResultsVisibility, type Tallies } from "@/lib/electionLogic";
import { prisma } from "@/lib/prisma";

type LiveTotals = Pick<
  Tallies,
  "ballotCount" | "votesByCandidate" | "votesByCandidateByStation" | "totalsByStationName"
>;

type Listener = (totals: LiveTotals | null) => void;

type Channel = {
  listeners: Set<Listener>;
  interval: ReturnType<typeof setInterval>;
  latest?: LiveTotals;
  refreshing: boolean;
  refreshAgain: boolean;
};

const channels = new Map<string, Channel>();

export async function liveElectionState(electionId: string) {
  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: {
      status: true,
      closesAt: true,
      showLiveResultsToPublic: true,
      resultsPublishedAt: true,
      _count: { select: { ballots: true, candidates: true } },
    },
  });
  if (!election || !election._count.candidates || publicResultsVisibility(election) !== "live") {
    return null;
  }
  return election._count.ballots;
}

async function refreshChannel(electionId: string, channel: Channel) {
  if (channel.refreshing || !channel.listeners.size) return;
  channel.refreshing = true;
  try {
    const count = await liveElectionState(electionId);
    if (count === null) {
      for (const listener of channel.listeners) listener(null);
      return;
    }
    if (count === channel.latest?.ballotCount) return;

    const tally = await aggregateLiveTallies(electionId, { bypassCache: true });
    const totals = {
      ballotCount: tally.ballotCount,
      votesByCandidate: tally.votesByCandidate,
      votesByCandidateByStation: tally.votesByCandidateByStation,
      totalsByStationName: tally.totalsByStationName,
    };
    channel.latest = totals;
    for (const listener of channel.listeners) listener(totals);
  } catch {
    // Let clients reconcile through the normal endpoint if the database is unavailable.
    for (const listener of channel.listeners) listener(null);
  } finally {
    channel.refreshing = false;
    if (channel.refreshAgain) {
      channel.refreshAgain = false;
      void refreshChannel(electionId, channel);
    }
  }
}

export function subscribeToLiveResults(electionId: string, listener: Listener) {
  let channel = channels.get(electionId);
  if (!channel) {
    const created: Channel = {
      listeners: new Set(),
      // Reconcile votes committed by another server instance.
      interval: setInterval(() => void refreshChannel(electionId, created), 3_000),
      refreshing: false,
      refreshAgain: false,
    };
    channel = created;
    channels.set(electionId, created);
  }
  const subscribed = channel;
  subscribed.listeners.add(listener);
  if (subscribed.latest) listener(subscribed.latest);
  void refreshChannel(electionId, subscribed);
  return () => {
    subscribed.listeners.delete(listener);
    if (!subscribed.listeners.size) {
      clearInterval(subscribed.interval);
      channels.delete(electionId);
    }
  };
}

export function notifyLiveResults(electionId: string) {
  const channel = channels.get(electionId);
  if (!channel) return;
  if (channel.refreshing) {
    channel.refreshAgain = true;
  } else {
    void refreshChannel(electionId, channel);
  }
}
