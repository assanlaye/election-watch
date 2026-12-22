import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { NextRequest } from "next/server";
import { POST as createElection } from "@/app/api/admin/elections/route";
import { GET as getElection, PATCH as editElection } from "@/app/api/admin/elections/[id]/route";
import { PATCH as setStatus } from "@/app/api/admin/elections/[id]/status/route";
import { GET as appData } from "@/app/api/public/app-data/route";
import { GET as resultsStream } from "@/app/api/public/results-stream/route";
import { signSession } from "@/lib/auth";
import { notifyLiveResults } from "@/lib/livePublicResults";
import { prisma } from "@/lib/prisma";
import { publishOfficialResults } from "@/lib/publishResults";
import { eligibilityFailure, identityFromVerifiedEmail, voterRosterEligibility } from "@/lib/voterIdentity";

const target = new URL(process.env.DATABASE_URL ?? "");
assert.equal(target.hostname, "127.0.0.1");
assert.equal(target.pathname, "/election_live_results_test", "Use a disposable local database.");
process.env.JWT_SECRET = randomBytes(40).toString("hex");

const suffix = Date.now().toString();
const origin = "http://localhost:4000";
const streamAbort = new AbortController();

async function publicData(id: string, fresh = true) {
  const response = await appData(
    new NextRequest(`${origin}/api/public/app-data?electionId=${id}${fresh ? "&fresh=1" : ""}`),
  );
  assert.equal(response.status, 200);
  return (await response.json()).data;
}

function openStream(id: string) {
  return resultsStream(new NextRequest(
    `${origin}/api/public/results-stream?electionId=${id}`,
    { signal: streamAbort.signal },
  ));
}

async function nextTotals(reader: ReadableStreamDefaultReader<Uint8Array>) {
  const { value, done } = await reader.read();
  assert.equal(done, false);
  const text = new TextDecoder().decode(value);
  assert.match(text, /^data: /);
  return JSON.parse(text.slice(6));
}

async function verify() {
  const unit = await prisma.organizationUnit.upsert({
    where: { code: "UTGSU" },
    create: { code: "UTGSU", name: "Synthetic Test Union" },
    update: {},
  });
  const admin = await prisma.adminUser.create({
    data: {
      username: `live-test-${suffix}`,
      passwordHash: "unused-test-credential",
      assignments: { create: { unitId: unit.id } },
    },
  });
  const token = await signSession({ sub: admin.id, username: admin.username, role: admin.role });
  const request = (method: string, payload: object) => new NextRequest(
    `${origin}/api/admin/elections`,
    {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
  );

  async function fixture(name: string, showLive?: boolean) {
    const title = `${name} ${suffix}`;
    const year = "2099";
    const response = await createElection(request("POST", {
      title, year, type: "UTGSU",
      closesAt: new Date(Date.now() + 600_000).toISOString(),
      showLiveResultsToPublic: showLive,
    }));
    assert.ok(response.ok, await response.clone().text());
    const { election } = await response.json();
    assert.equal(election.showLiveResultsToPublic, showLive ?? false);
    const candidate = await prisma.candidate.create({
      data: { electionId: election.id, name: "Test Candidate", position: "President" },
    });
    const station = await prisma.pollingStation.findFirstOrThrow({ where: { electionId: election.id } });
    await prisma.eligibleVoter.create({
      data: { electionId: election.id, matNumber: "99119911" },
    });
    const ctx = { params: Promise.resolve({ id: election.id }) };
    const confirmation = `${title} ${year}`;
    return {
      id: election.id as string,
      candidateId: candidate.id,
      confirmation,
      edit: (live: boolean) => editElection(request("PATCH", { showLiveResultsToPublic: live }), ctx),
      schedule: (closesAt: Date) => editElection(request("PATCH", { closesAt: closesAt.toISOString() }), ctx),
      status: (status: "open" | "closed" | "draft", expected?: boolean) => setStatus(request("PATCH", {
        status, confirmation, expectedShowLiveResultsToPublic: expected,
      }), ctx),
      details: () => getElection(new NextRequest(`${origin}/api/admin/elections/${election.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      }), ctx),
      ballot: (key: string) => prisma.ballot.create({
        data: {
          electionId: election.id,
          stationId: station.id,
          voterKeyHash: key,
          selectionsJson: JSON.stringify({ President: candidate.id }),
        },
      }),
    };
  }

  const live = await fixture("Live mode", true);
  const rosterElection = { id: live.id, requiresEligibleVoters: true };
  const onRoster = identityFromVerifiedEmail({
    userId: "test-listed",
    email: "as99119911+clerk_test@utg.edu.gm",
  });
  const offRoster = identityFromVerifiedEmail({
    userId: "test-unlisted",
    email: "as99119912@utg.edu.gm",
  });
  assert.deepEqual(await voterRosterEligibility(rosterElection, onRoster), {
    required: true,
    registered: true,
  });
  assert.equal(await eligibilityFailure(rosterElection, onRoster), null);
  assert.equal((await voterRosterEligibility(rosterElection, offRoster)).registered, false);
  assert.equal((await eligibilityFailure(rosterElection, offRoster))?.status, 403);
  assert.equal((await openStream(live.id)).status, 204);
  assert.equal((await live.edit(false)).status, 200);
  assert.equal((await live.edit(true)).status, 200);
  assert.equal((await live.status("open", false)).status, 409);
  const liveDeadline = new Date(Date.now() + 12_000);
  assert.equal((await live.schedule(liveDeadline)).status, 200);
  assert.equal((await live.status("open", true)).status, 200);
  assert.equal((await live.status("closed")).status, 403);
  assert.equal((await live.status("draft")).status, 403);
  assert.equal((await live.schedule(new Date(Date.now() + 60_000))).status, 400);
  assert.equal((await live.edit(false)).status, 400);
  assert.equal((await publicData(live.id)).resultsVisibility, "live");
  const responses = await Promise.all([openStream(live.id), openStream(live.id)]);
  const readers = responses.map((response) => {
    assert.equal(response.status, 200);
    assert.ok(response.body);
    return response.body.getReader();
  });
  const initial = await Promise.all(readers.map(nextTotals));
  assert.deepEqual(initial.map((totals) => totals.ballotCount), [0, 0]);
  await live.ballot("live-first");
  notifyLiveResults(live.id);
  const updated = await Promise.all(readers.map(nextTotals));
  assert.deepEqual(updated.map((totals) => totals.ballotCount), [1, 1]);
  assert.equal(updated[1].votesByCandidate[live.candidateId], 1);
  // A commit on another server has no local notification.
  await live.ballot("live-second");
  const reconciled = await Promise.all(readers.map(nextTotals));
  assert.deepEqual(reconciled.map((totals) => totals.ballotCount), [2, 2]);
  assert.equal((await publicData(live.id, false)).votingOpen, true);
  await delay(Math.max(0, liveDeadline.getTime() - Date.now()) + 20);
  assert.deepEqual(await Promise.all(readers.map(nextTotals)), [null, null]);
  const unofficial = await publicData(live.id, false);
  assert.equal(unofficial.votingOpen, false);
  assert.equal(unofficial.status, "final");
  assert.equal(unofficial.resultsVisibility, "unofficial");
  assert.equal(unofficial.recordedTotalVotes, 2);
  assert.equal((await (await live.details()).json()).election.status, "closed");
  assert.equal((await live.status("closed")).status, 403);
  assert.equal((await live.status("open")).status, 403);
  // This regression runs with the phase A.2 database guards installed.
  await assert.rejects(live.ballot("late-ballot"), /Voting period has ended/);

  const held = await fixture("Held mode");
  const heldDeadline = new Date(Date.now() + 5_000);
  assert.equal((await held.schedule(heldDeadline)).status, 200);
  assert.equal((await held.status("open", false)).status, 200);
  await held.ballot("held-first");
  const otherStation = await prisma.pollingStation.create({
    data: { electionId: held.id, name: "Other Campus", location: "Test Campus" },
  });
  await prisma.ballot.create({
    data: {
      electionId: held.id,
      stationId: otherStation.id,
      voterKeyHash: "held-other-campus",
      selectionsJson: JSON.stringify({ President: held.candidateId }),
    },
  });
  assert.equal((await openStream(held.id)).status, 204);
  const hidden = await publicData(held.id);
  assert.equal(hidden.resultsVisibility, "withheld");
  assert.equal(hidden.recordedTotalVotes, 0);
  assert.equal(hidden.candidates[0].votes, 0);
  await assert.rejects(
    publishOfficialResults({
      electionId: held.id, publishedById: admin.id, confirmation: held.confirmation, mode: "all",
    }),
    /scheduled voting deadline/,
  );
  await delay(Math.max(0, heldDeadline.getTime() - Date.now()) + 20);
  assert.equal((await publicData(held.id)).resultsVisibility, "withheld");
  await publishOfficialResults({
    electionId: held.id, publishedById: admin.id, confirmation: held.confirmation,
    mode: "station", stationId: otherStation.id,
  });
  const official = await publicData(held.id);
  assert.equal(official.resultsVisibility, "official");
  assert.equal(official.votingOpen, false);
  assert.equal((await prisma.election.findUniqueOrThrow({ where: { id: held.id } })).status, "closed");
  assert.equal(official.recordedTotalVotes, 1);
  assert.equal(official.candidates[0].votes, 1);
  assert.deepEqual(official.officialResultsScope, { publishedStations: 1, totalStations: 2 });
  await publishOfficialResults({
    electionId: held.id, publishedById: admin.id, confirmation: held.confirmation, mode: "all",
  });
  assert.equal((await publicData(held.id)).recordedTotalVotes, 2);
  console.log("Verified automatic deadline closure, late ballot rejection, draft-only changes, roster eligibility, live streams, withheld results, and partial/full official publication.");
}

verify().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  streamAbort.abort();
  await prisma.$disconnect();
});
