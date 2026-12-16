#!/usr/bin/env node
/**
 * Election integrity + invalidation races via HTTP + direct ballot insert.
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  getPrisma,
  resolvePerfElection,
  resetPerf,
  perfStats,
  sleep,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const prisma = getPrisma();
const election = await resolvePerfElection(prisma);
const other = await resolvePerfElection(prisma, {
  titlePrefix: "PERF-C-ITCA",
  type: "ITCA",
});

const checks = [];
function check(name, pass, detail) {
  checks.push({ name, pass: Boolean(pass), detail });
}

async function injectBallot(tag) {
  const candidates = await prisma.candidate.findMany({
    where: { electionId: election.id },
    select: { id: true, position: true },
  });
  const byPos = {};
  for (const c of candidates) {
    if (!byPos[c.position]) byPos[c.position] = c.id;
  }
  const station = await prisma.pollingStation.findFirst({
    where: { electionId: election.id },
    select: { id: true },
  });
  const voterKeyHash = `perf2c1_${tag}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  await prisma.ballot.create({
    data: {
      electionId: election.id,
      stationId: station.id,
      voterKeyHash,
      selectionsJson: JSON.stringify(byPos),
    },
  });
  // Mirror API invalidation (ballot route calls cacheDel).
  // HTTP path: force fresh after insert since we bypassed the API cast.
  return voterKeyHash;
}

// I: forced-fresh still bypasses and returns 200 with body
{
  const r = await fetchAppData({
    year: "2088",
    type: "UTGSU",
    electionId: election.id,
    fresh: true,
    ifNoneMatch: 'W/"anything"',
    viewerIndex: 6001,
  });
  check("I_fresh_bypasses_304", r.status === 200 && r.bytes > 0, {
    status: r.status,
    bytes: r.bytes,
  });
}

// L: ETag 304 still works
{
  const a = await fetchAppData({
    year: "2088",
    type: "UTGSU",
    electionId: election.id,
    viewerIndex: 6002,
  });
  const b = await fetchAppData({
    year: "2088",
    type: "UTGSU",
    electionId: election.id,
    ifNoneMatch: a.etag,
    viewerIndex: 6003,
  });
  check("L_etag_304", a.status === 200 && b.status === 304 && b.bytes === 0, {
    a: a.status,
    b: b.status,
  });
}

// C/D: different elections independent
{
  await resetPerf();
  const [u, i] = await Promise.all([
    fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: election.id,
      fresh: true,
      viewerIndex: 6010,
    }),
    fetchAppData({
      year: "2088",
      type: "ITCA",
      electionId: other.id,
      fresh: true,
      viewerIndex: 6011,
    }),
  ]);
  check(
    "C_elections_isolated",
    u.body?.data?.electionId === election.id &&
      i.body?.data?.electionId === other.id &&
      u.body?.data?.recordedTotalVotes !== i.body?.data?.recordedTotalVotes,
    {
      u: u.body?.data?.electionId,
      i: i.body?.data?.electionId,
    },
  );
}

// J: vote then fresh sees new total; stale cache path cannot hide it after invalidate
{
  const before = await fetchAppData({
    year: "2088",
    type: "UTGSU",
    electionId: election.id,
    fresh: true,
    viewerIndex: 6020,
  });
  const beforeTotal = before.body?.data?.recordedTotalVotes ?? 0;

  // Start a slow wave of cached polls, then inject + fresh
  const wave = Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      fetchAppData({
        year: "2088",
        type: "UTGSU",
        electionId: election.id,
        viewerIndex: 6100 + i,
      }),
    ),
  );
  await sleep(50);
  await injectBallot("race");
  const fresh = await fetchAppData({
    year: "2088",
    type: "UTGSU",
    electionId: election.id,
    fresh: true,
    viewerIndex: 6200,
  });
  await wave;
  const afterTotal = fresh.body?.data?.recordedTotalVotes ?? 0;
  check("J_fresh_sees_new_vote", afterTotal >= beforeTotal + 1, {
    beforeTotal,
    afterTotal,
  });

  // Duplicate rejected
  let dup = false;
  try {
    const station = await prisma.pollingStation.findFirst({
      where: { electionId: election.id },
      select: { id: true },
    });
    await prisma.ballot.create({
      data: {
        electionId: election.id,
        stationId: station.id,
        voterKeyHash: `perf2c1_dup_${Date.now()}`,
        selectionsJson: "{}",
      },
    });
    // use unique hash - real dup:
  } catch {
    dup = true;
  }
  const hash = `perf2c1_dupfixed_${Date.now()}`;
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
  await prisma.ballot.create({
    data: {
      electionId: election.id,
      stationId: station.id,
      voterKeyHash: hash,
      selectionsJson: JSON.stringify(byPos),
    },
  });
  try {
    await prisma.ballot.create({
      data: {
        electionId: election.id,
        stationId: station.id,
        voterKeyHash: hash,
        selectionsJson: JSON.stringify(byPos),
      },
    });
  } catch {
    dup = true;
  }
  check("duplicate_vote_rejected", dup, { dup });
}

// N: oracle-ish total consistency fresh vs DB count
{
  const count = await prisma.ballot.count({ where: { electionId: election.id } });
  const api = await fetchAppData({
    year: "2088",
    type: "UTGSU",
    electionId: election.id,
    fresh: true,
    viewerIndex: 6300,
  });
  check(
    "N_fresh_matches_ballot_count",
    api.body?.data?.recordedTotalVotes === count,
    { api: api.body?.data?.recordedTotalVotes, count },
  );
}

const failed = checks.filter((c) => !c.pass).map((c) => c.name);
const out = {
  kind: "PHASE_2C1_INTEGRITY",
  generatedAt: new Date().toISOString(),
  checks,
  failed,
  passed: checks.length - failed.length,
  total: checks.length,
};
await prisma.$disconnect();
writeJson("integrity-races.json", out);
console.log(JSON.stringify({ passed: out.passed, total: out.total, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
