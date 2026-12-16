#!/usr/bin/env node
/**
 * Election results correctness vs independent SQL oracle.
 * Also exercises duplicate ballot rejection and election isolation.
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  getPrisma,
  oracleTallies,
  resolvePerfElection,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const prisma = getPrisma();
const election = await resolvePerfElection(prisma, {
  year: "2088",
  type: "UTGSU",
});
const other = await resolvePerfElection(prisma, {
  titlePrefix: "PERF-C-ITCA",
  year: "2088",
  type: "ITCA",
});

const checks = [];

function record(name, pass, detail) {
  checks.push({ name, pass, detail });
}

// Oracle vs API (fresh) vs API (cached)
const oracle = await oracleTallies(prisma, election.id);
const apiFresh = await fetchAppData({
  year: "2088",
  type: "UTGSU",
  electionId: election.id,
  fresh: true,
  viewerIndex: 200,
});
const apiCached = await fetchAppData({
  year: "2088",
  type: "UTGSU",
  electionId: election.id,
  viewerIndex: 201,
});

const freshVotes = Object.fromEntries(
  (apiFresh.body?.data?.candidates || []).map((c) => [c.id, c.votes ?? 0]),
);
const cachedVotes = Object.fromEntries(
  (apiCached.body?.data?.candidates || []).map((c) => [c.id, c.votes ?? 0]),
);

function votesEqual(a, b) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if ((a[k] || 0) !== (b[k] || 0)) return false;
  }
  return true;
}

record(
  "fresh_matches_oracle_candidate_votes",
  votesEqual(freshVotes, oracle.votesByCandidate),
  { oracleBallots: oracle.ballotCount, apiTotal: apiFresh.body?.data?.recordedTotalVotes },
);
record(
  "cached_matches_oracle_candidate_votes",
  votesEqual(cachedVotes, oracle.votesByCandidate),
  { apiTotal: apiCached.body?.data?.recordedTotalVotes },
);
record(
  "fresh_ballot_count_matches_oracle",
  (apiFresh.body?.data?.recordedTotalVotes ?? -1) === oracle.ballotCount,
  {
    api: apiFresh.body?.data?.recordedTotalVotes,
    oracle: oracle.ballotCount,
  },
);

// Station map presence when live
const stationMap = apiFresh.body?.data?.votesByCandidateByStation || {};
record(
  "station_breakdown_present",
  typeof stationMap === "object" && Object.keys(stationMap).length > 0,
  { stations: Object.keys(stationMap).length },
);

// Inject valid ballot → totals increase
const station = await prisma.pollingStation.findFirst({
  where: { electionId: election.id },
  select: { id: true },
});
const candidates = await prisma.candidate.findMany({
  where: { electionId: election.id },
  select: { id: true, position: true },
});
const byPos = {};
for (const c of candidates) {
  if (!byPos[c.position]) byPos[c.position] = c.id;
}
const voterKeyHash = `perf_corr_${Date.now()}`;
await prisma.ballot.create({
  data: {
    electionId: election.id,
    stationId: station.id,
    voterKeyHash,
    selectionsJson: JSON.stringify(byPos),
  },
});
const after = await oracleTallies(prisma, election.id);
record(
  "successful_vote_increments_oracle",
  after.ballotCount === oracle.ballotCount + 1,
  { before: oracle.ballotCount, after: after.ballotCount },
);

const apiAfter = await fetchAppData({
  year: "2088",
  type: "UTGSU",
  electionId: election.id,
  fresh: true,
  viewerIndex: 202,
});
record(
  "successful_vote_visible_fresh",
  (apiAfter.body?.data?.recordedTotalVotes ?? 0) === after.ballotCount,
  {
    api: apiAfter.body?.data?.recordedTotalVotes,
    oracle: after.ballotCount,
  },
);

// Duplicate vote rejected at DB unique constraint
let dupRejected = false;
try {
  await prisma.ballot.create({
    data: {
      electionId: election.id,
      stationId: station.id,
      voterKeyHash,
      selectionsJson: JSON.stringify(byPos),
    },
  });
} catch {
  dupRejected = true;
}
const afterDup = await oracleTallies(prisma, election.id);
record("duplicate_vote_rejected", dupRejected && afterDup.ballotCount === after.ballotCount, {
  ballotCount: afterDup.ballotCount,
});

// Cross-election isolation: ITCA totals unchanged by UTGSU inject
const itcaBefore = await oracleTallies(prisma, other.id);
const itcaApi = await fetchAppData({
  year: "2088",
  type: "ITCA",
  electionId: other.id,
  fresh: true,
  viewerIndex: 203,
});
record(
  "no_cross_election_leakage",
  (itcaApi.body?.data?.recordedTotalVotes ?? -1) === itcaBefore.ballotCount &&
    (itcaApi.body?.data?.electionId === other.id),
  {
    itcaApi: itcaApi.body?.data?.recordedTotalVotes,
    itcaOracle: itcaBefore.ballotCount,
    electionId: itcaApi.body?.data?.electionId,
  },
);

// Percentages consistency if provided
const cands = apiAfter.body?.data?.candidates || [];
let pctOk = true;
for (const c of cands) {
  if (c.percentage == null) continue;
  const expected =
    after.ballotCount > 0
      ? Math.round(((c.votes || 0) / after.ballotCount) * 1000) / 10
      : 0;
  // Allow small rounding differences across implementations
  if (Math.abs((c.percentage || 0) - expected) > 1.5) pctOk = false;
}
record("vote_percentages_reasonable_or_absent", pctOk, {
  sample: cands.slice(0, 3).map((c) => ({
    id: c.id,
    votes: c.votes,
    percentage: c.percentage,
  })),
});

// Unpublished restriction: if showLiveResultsToPublic false → zeros (create temp check via DB flag read)
const flags = await prisma.election.findUnique({
  where: { id: election.id },
  select: { showLiveResultsToPublic: true, resultsPublishedAt: true, status: true },
});
record(
  "live_reveal_flag_consistent",
  Boolean(flags.showLiveResultsToPublic) || Boolean(flags.resultsPublishedAt)
    ? (apiAfter.body?.data?.recordedTotalVotes ?? 0) > 0
    : (apiAfter.body?.data?.recordedTotalVotes ?? 0) === 0,
  flags,
);

const out = {
  kind: "PHASE_2B1_CORRECTNESS",
  generatedAt: new Date().toISOString(),
  electionId: election.id,
  oracleSource: "direct SQL jsonb_each_text on Ballot.selectionsJson",
  checks,
  failed: checks.filter((c) => !c.pass).map((c) => c.name),
  passed: checks.filter((c) => c.pass).length,
  total: checks.length,
};

await prisma.$disconnect();
const pathOut = writeJson("correctness.json", out);
console.log(JSON.stringify({ wrote: pathOut, failed: out.failed, passed: out.passed, total: out.total }, null, 2));
process.exit(out.failed.length ? 1 : 0);
