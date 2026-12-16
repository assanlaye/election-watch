#!/usr/bin/env node
/**
 * ETag / cache isolation + conditional request matrix for public app-data.
 * Public endpoint — auth checks are rate-limit only (document that).
 */
import {
  assertBenchHttpAllowed,
  fetchAppData,
  getPrisma,
  resolvePerfElection,
  writeJson,
} from "./lib/common.mjs";

assertBenchHttpAllowed();

const prisma = getPrisma();
const utgsu = await resolvePerfElection(prisma, {
  titlePrefix: "PERF-C-UTGSU",
  year: "2088",
  type: "UTGSU",
});
const itca = await resolvePerfElection(prisma, {
  titlePrefix: "PERF-C-ITCA",
  year: "2088",
  type: "ITCA",
});

const cases = [];

async function check(name, fn, expect) {
  const r = await fn();
  const pass = expect(r);
  cases.push({
    name,
    pass,
    status: r.status,
    etag: r.etag,
    bytes: r.bytes,
    cacheControl: r.cacheControl,
  });
}

const first = await fetchAppData({
  year: "2088",
  type: "UTGSU",
  electionId: utgsu.id,
  viewerIndex: 50,
});
await check("initial_no_etag", async () => first, (r) => r.status === 200 && Boolean(r.etag));

await check(
  "matching_etag_304",
  () =>
    fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: utgsu.id,
      ifNoneMatch: first.etag,
      viewerIndex: 51,
    }),
  (r) => r.status === 304 && r.bytes === 0,
);

await check(
  "outdated_etag_200",
  () =>
    fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: utgsu.id,
      ifNoneMatch: 'W/"outdated"',
      viewerIndex: 52,
    }),
  (r) => r.status === 200 && r.bytes > 0,
);

await check(
  "invalid_etag_200",
  () =>
    fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: utgsu.id,
      ifNoneMatch: "not-an-etag",
      viewerIndex: 53,
    }),
  (r) => r.status === 200,
);

await check(
  "fresh_bypasses_304",
  () =>
    fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: utgsu.id,
      fresh: true,
      ifNoneMatch: first.etag,
      viewerIndex: 54,
    }),
  (r) => r.status === 200 && r.bytes > 0,
);

const itcaRes = await fetchAppData({
  year: "2088",
  type: "ITCA",
  electionId: itca.id,
  viewerIndex: 55,
});
await check("election_switch_different_etag", async () => itcaRes, (r) => {
  return r.status === 200 && r.etag && r.etag !== first.etag;
});

await check(
  "utgsu_etag_on_itca_not_304",
  () =>
    fetchAppData({
      year: "2088",
      type: "ITCA",
      electionId: itca.id,
      ifNoneMatch: first.etag,
      viewerIndex: 56,
    }),
  (r) => r.status === 200,
);

// Cache-Control for live open election should be short public SWR (not private auth)
await check(
  "cache_control_live_short",
  () =>
    fetchAppData({
      year: "2088",
      type: "UTGSU",
      electionId: utgsu.id,
      viewerIndex: 57,
    }),
  (r) =>
    typeof r.cacheControl === "string" &&
    /max-age=3/.test(r.cacheControl) &&
    /public/.test(r.cacheControl),
);

const hist = await prisma.election.findFirst({
  where: { title: { startsWith: "PERF-C-UTGSU-HIST" } },
  select: { id: true, year: true, type: true, resultsPublishedAt: true },
});

if (hist) {
  const h = await fetchAppData({
    year: hist.year,
    type: hist.type,
    electionId: hist.id,
    viewerIndex: 58,
  });
  cases.push({
    name: "published_history_cache_control",
    pass: h.status === 200 && /max-age=30/.test(h.cacheControl || ""),
    status: h.status,
    etag: h.etag,
    bytes: h.bytes,
    cacheControl: h.cacheControl,
    published: Boolean(hist.resultsPublishedAt),
  });
}

const out = {
  kind: "PHASE_2B1_ETAG_ISOLATION",
  generatedAt: new Date().toISOString(),
  authNote:
    "GET /api/public/app-data is unauthenticated by design. Authorization for unpublished live tallies is gated by shouldRevealVotesToPublic / election status — not per-user. No user-private payload in this response.",
  dimensionsCovered: [
    "electionId/year/type cache key",
    "ETag from electionId+year+status+recordedTotalVotes+votingOpen+candidate votes",
    "fresh=1 bypass",
    "Cache-Control public short TTL for live",
  ],
  notApplicable: [
    "user-specific response reuse (public endpoint)",
    "role/permission scope on this route",
    "logout/account switching affecting public tallies",
  ],
  cases,
  failed: cases.filter((c) => !c.pass).map((c) => c.name),
};

await prisma.$disconnect();
const pathOut = writeJson("etag-isolation.json", out);
console.log(JSON.stringify({ wrote: pathOut, failed: out.failed, pass: cases.filter((c) => c.pass).length, total: cases.length }, null, 2));
