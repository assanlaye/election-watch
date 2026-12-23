import { createHash } from "crypto";
import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  aggregateLiveTallies,
  findElectionForPublic,
  latestReleaseSnapshot,
  loadBallots,
  projectUserAppData,
  publicResultsVisibility,
  talliesFromRelease,
  type Tallies,
  type UserAppData,
} from "@/lib/electionLogic";
import {
  perfAddMs,
  perfEnabled,
  perfRequestLocalBegin,
  perfRequestLocalSnapshot,
  perfStatus,
  perfTrace,
} from "@/lib/perfInstrument";
import { prisma } from "@/lib/prisma";
import { parseStationIds } from "@/lib/publishResults";
import { rateLimit } from "@/lib/rateLimit";
import { cacheDel, cacheGetOrSet } from "@/lib/ttlCache";

/** Weak ETag from election, roster count, portraits, parties, announcements and revealed tallies. */
function appDataEtag(data: UserAppData): string {
  const candidates = (data.candidates ?? [])
    .map((c) => JSON.stringify([c.id, c.votes ?? 0, c.photo]))
    .sort()
    .join("|");
  const raw = [
    data.electionId || "",
    data.electionYear || "",
    data.status || "",
    data.resultsVisibility || "",
    String(data.officialResultsScope?.publishedStations ?? ""),
    String(data.registeredVoters),
    String(data.recordedTotalVotes ?? 0),
    String(data.votingOpen ? 1 : 0),
    candidates,
    // Logo URLs carry each party's last edit time.
    (data.partyCamps ?? []).map((c) => c.logoDataUrl ?? c.id).join("|"),
    // Otherwise a new announcement is hidden behind a 304.
    JSON.stringify((data.announcements ?? []).map((a) => [a.id, a.title, a.body])),
  ].join(";");
  return `W/"${createHash("sha1").update(raw).digest("base64url")}"`;
}

function etagsMatch(ifNoneMatch: string | null, etag: string): boolean {
  if (!ifNoneMatch) return false;
  const want = etag.replace(/^W\//, "").replaceAll('"', "");
  return ifNoneMatch
    .split(",")
    .map((p) => p.trim().replace(/^W\//, "").replaceAll('"', ""))
    .some((p) => p === want || p === "*");
}

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

function emptyTallies(): Tallies {
  return {
    votesByCandidate: {},
    votesByCandidateByStation: {},
    totalsByStationName: {},
    totalsByStationId: {},
    ballotCount: 0,
    includedBallotIds: [],
  };
}

function talliesFromSnapshot(raw: string | null | undefined): {
  tallies: Tallies;
  recordedInvalidVotes: number;
} | null {
  if (!raw?.trim()) return null;
  try {
    const snap = JSON.parse(raw) as Partial<UserAppData> & {
      ballotCount?: number;
      candidates?: Array<{
        id?: string;
        votes?: number;
        votesByStation?: Record<string, number>;
      }>;
    };
    const votesByCandidate: Record<string, number> = {};
    const votesByCandidateByStation: Record<
      string,
      Record<string, number>
    > = {};
    for (const c of snap.candidates ?? []) {
      if (!c?.id) continue;
      votesByCandidate[c.id] = Number(c.votes) || 0;
      for (const [station, n] of Object.entries(c.votesByStation ?? {})) {
        const votes = Number(n) || 0;
        if (votes <= 0) continue;
        const bucket = (votesByCandidateByStation[station] ??= {});
        bucket[c.id] = votes;
      }
    }
    const ballotCount =
      Number(snap.recordedTotalVotes) || Number(snap.ballotCount) || 0;
    const hasCandidateVotes = Object.keys(votesByCandidate).length > 0;
    // Incomplete / legacy snapshots (e.g. only { ballotCount }) must not
    // short-circuit the live aggregate fallback — that zeroed the UI.
    if (!hasCandidateVotes) return null;
    return {
      tallies: {
        votesByCandidate,
        votesByCandidateByStation,
        totalsByStationName: snap.approvedStationVoteTotalsByName ?? {},
        totalsByStationId: {},
        ballotCount:
          ballotCount ||
          Object.values(votesByCandidate).reduce((a, b) => a + b, 0),
        includedBallotIds: [],
      },
      recordedInvalidVotes: Math.max(
        0,
        Math.floor(Number(snap.recordedInvalidVotes) || 0),
      ),
    };
  } catch {
    return null;
  }
}

async function buildAppData(params: {
  electionId: string | null;
  year: string | null;
  type: string | null;
  /** Skip the short tally cache so a vote just cast shows up immediately. */
  fresh?: boolean;
}): Promise<{ data: UserAppData; published: boolean } | null> {
  const election = await findElectionForPublic({
    electionId: params.electionId,
    year: params.year,
    type: params.type,
    slim: true,
  });
  if (!election) return null;

  const visibility = publicResultsVisibility(election);
  const published = visibility === "official";

  let tallies = emptyTallies();
  let recordedInvalidVotes = 0;
  let officialResultsScope: UserAppData["officialResultsScope"];
  if (published) {
    const [snapRow, release] = await Promise.all([
      prisma.election.findUnique({
        where: { id: election.id },
        select: { resultsSnapshotJson: true },
      }),
      latestReleaseSnapshot(election.id),
    ]);
    const snapshot = release
      ? talliesFromSnapshot(release.snapshotJson)
      : talliesFromSnapshot(snapRow?.resultsSnapshotJson);
    const stationIds = parseStationIds(release?.stationIdsJson);
    if (release && stationIds.length) {
      officialResultsScope = {
        publishedStations: election.stations.filter((s) => stationIds.includes(s.id)).length,
        totalStations: election.stations.length,
      };
    }
    if (snapshot && (!release || snapshot.tallies.ballotCount === release.ballotCount)) {
      tallies = snapshot.tallies;
      recordedInvalidVotes = snapshot.recordedInvalidVotes;
    } else if (release && (stationIds.length || parseStationIds(release.includedBallotIdsJson).length)) {
      // Rebuild older incomplete snapshots only from the ballots in that release.
      tallies = talliesFromRelease(await loadBallots(election.id), release);
    } else if (!release) {
      // Imported history can have a publication marker but no release record.
      tallies = await aggregateLiveTallies(election.id, {
        bypassCache: params.fresh,
      });
    }
  } else if (visibility !== "withheld") {
    tallies = await aggregateLiveTallies(election.id, {
      bypassCache: params.fresh,
    });
  }

  return {
    published,
    data: {
      ...projectUserAppData(election, tallies, {
        revealVotes: visibility !== "withheld",
        recordedInvalidVotes,
      }),
      resultsVisibility: visibility,
      officialResultsScope,
    },
  };
}

export async function GET(req: NextRequest) {
  const t0 = performance.now();
  if (perfEnabled()) perfRequestLocalBegin();

  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`public:${ip}`, 120, 60_000);
  if (!limited.ok) {
    perfStatus(429);
    return withCors(
      req,
      Response.json(
        { error: "Too many requests" },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSec) },
        },
      ),
    );
  }

  const { searchParams } = new URL(req.url);
  const electionId = searchParams.get("electionId");
  const year = searchParams.get("year");
  const type = searchParams.get("type") || searchParams.get("unit");
  const fresh = searchParams.get("fresh") === "1";
  const ifNoneMatch = req.headers.get("if-none-match");

  const cacheKey = `app-data:v3:${electionId ?? ""}:${year ?? ""}:${(type ?? "").toUpperCase()}`;
  // Published history can cache longer; live races stay short.
  // fresh=1 is reserved for post-vote (or explicit) bypass — not interval polling.
  // NOTE (Phase 2B.1): ETag/304 is evaluated AFTER this build/cache step.
  const tBuild0 = performance.now();
  const loadCached = () =>
    cacheGetOrSet(cacheKey, 8_000, () => buildAppData({ electionId, year, type }));
  let bundled = fresh
    ? await buildAppData({ electionId, year, type, fresh: true })
    : await loadCached();
  if (!fresh && bundled?.data.votingOpen && Date.parse(bundled.data.closesAt ?? "") <= Date.now()) {
    cacheDel(cacheKey);
    bundled = await loadCached();
  }
  const buildMs = performance.now() - tBuild0;
  if (perfEnabled()) perfAddMs("dbWork", buildMs);

  if (!bundled) {
    perfStatus(404);
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const tEtag0 = performance.now();
  const etag = appDataEtag(bundled.data);
  const etagMs = performance.now() - tEtag0;
  if (perfEnabled()) perfAddMs("etagCompute", etagMs);

  const remainingSeconds = bundled.data.votingOpen
    ? Math.max(0, Math.floor((Date.parse(bundled.data.closesAt ?? "") - Date.now()) / 1_000))
    : null;
  const cacheControl = fresh
    ? "no-store"
    : bundled.published
      ? "public, max-age=30, s-maxage=60, stale-while-revalidate=120"
      : remainingSeconds !== null
        ? `public, max-age=${Math.min(3, remainingSeconds)}, s-maxage=${Math.min(5, remainingSeconds)}, must-revalidate`
        : "public, max-age=3, s-maxage=5, stale-while-revalidate=15";

  if (!fresh && etagsMatch(ifNoneMatch, etag)) {
    const notModified = new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": cacheControl,
      },
    });
    const totalMs = performance.now() - t0;
    if (perfEnabled()) {
      perfAddMs("request", totalMs);
      perfStatus(304);
      const local = perfRequestLocalSnapshot();
      perfTrace({
        at: new Date().toISOString(),
        path: "/api/public/app-data",
        fresh,
        hadIfNoneMatch: Boolean(ifNoneMatch),
        status: 304,
        cache: fresh ? "bypass" : "n/a",
        tallyCalls: local.tallyCalls,
        sqlDuring: local.sqlDuring,
        etagMs,
        buildMs,
        serializeMs: 0,
        totalMs,
        bodyBytes: 0,
      });
    }
    return withCors(req, notModified);
  }

  const tSer0 = performance.now();
  const res = Response.json({ data: bundled.data, source: "api" });
  const serializeMs = performance.now() - tSer0;
  if (perfEnabled()) perfAddMs("serialize", serializeMs);
  res.headers.set("ETag", etag);
  res.headers.set("Cache-Control", cacheControl);
  const totalMs = performance.now() - t0;
  if (perfEnabled()) {
    perfAddMs("request", totalMs);
    perfStatus(200);
    const local = perfRequestLocalSnapshot();
    // Approximate body size from JSON length without double-serializing hot path.
    const bodyBytes = Number(res.headers.get("content-length") || 0);
    perfTrace({
      at: new Date().toISOString(),
      path: "/api/public/app-data",
      fresh,
      hadIfNoneMatch: Boolean(ifNoneMatch),
      status: 200,
      cache: fresh ? "bypass" : "n/a",
      tallyCalls: local.tallyCalls,
      sqlDuring: local.sqlDuring,
      etagMs,
      buildMs,
      serializeMs,
      totalMs,
      bodyBytes,
    });
  }
  return withCors(req, res);
}
