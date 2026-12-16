import { createHash } from "crypto";
import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  aggregateLiveTallies,
  findElectionForPublic,
  latestReleaseSnapshot,
  projectUserAppData,
  shouldRevealVotesToPublic,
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
import { rateLimit } from "@/lib/rateLimit";
import { cacheGetOrSet } from "@/lib/ttlCache";

/** Weak ETag from election + revealed tallies — enables 304 on unchanged polls. */
function appDataEtag(data: UserAppData): string {
  const votes = (data.candidates ?? [])
    .map((c) => `${c.id}:${c.votes ?? 0}`)
    .sort()
    .join("|");
  const raw = [
    data.electionId || "",
    data.electionYear || "",
    data.status || "",
    String(data.recordedTotalVotes ?? 0),
    String(data.votingOpen ? 1 : 0),
    votes,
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

  const published = Boolean(election.resultsPublishedAt);
  const revealVotes = shouldRevealVotesToPublic(election);

  let tallies = emptyTallies();
  let recordedInvalidVotes = 0;
  if (revealVotes) {
    if (published) {
      const snapRow = await prisma.election.findUnique({
        where: { id: election.id },
        select: { resultsSnapshotJson: true },
      });
      const fromElection = talliesFromSnapshot(snapRow?.resultsSnapshotJson);
      if (fromElection) {
        tallies = fromElection.tallies;
        recordedInvalidVotes = fromElection.recordedInvalidVotes;
      } else {
        const release = await latestReleaseSnapshot(election.id);
        const fromRelease = talliesFromSnapshot(release?.snapshotJson);
        if (fromRelease) {
          tallies = fromRelease.tallies;
          recordedInvalidVotes = fromRelease.recordedInvalidVotes;
        } else {
          tallies = await aggregateLiveTallies(election.id, {
            bypassCache: params.fresh,
          });
        }
      }
      // Older snapshots omit per-station candidate votes — fill from live ballots.
      if (Object.keys(tallies.votesByCandidateByStation).length === 0) {
        const live = await aggregateLiveTallies(election.id, {
          bypassCache: params.fresh,
        });
        tallies = {
          ...tallies,
          votesByCandidateByStation: live.votesByCandidateByStation,
          totalsByStationName:
            Object.keys(live.totalsByStationName).length > 0
              ? live.totalsByStationName
              : tallies.totalsByStationName,
        };
      }
    } else {
      tallies = await aggregateLiveTallies(election.id, {
        bypassCache: params.fresh,
      });
    }
  }

  return {
    published,
    data: projectUserAppData(election, tallies, {
      published,
      revealVotes,
      recordedInvalidVotes,
    }),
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

  // v2: payload includes candidate.votesByStation + votesByCandidateByStation.
  const cacheKey = `app-data:v2:${electionId ?? ""}:${year ?? ""}:${(type ?? "").toUpperCase()}`;
  // Published history can cache longer; live races stay short.
  // fresh=1 is reserved for post-vote (or explicit) bypass — not interval polling.
  // NOTE (Phase 2B.1): ETag/304 is evaluated AFTER this build/cache step.
  const tBuild0 = performance.now();
  const bundled = fresh
    ? await buildAppData({ electionId, year, type, fresh: true })
    : await cacheGetOrSet(cacheKey, 8_000, () =>
        buildAppData({ electionId, year, type }),
      );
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

  if (!fresh && etagsMatch(ifNoneMatch, etag)) {
    const notModified = new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": bundled.published
          ? "public, max-age=30, s-maxage=60, stale-while-revalidate=120"
          : "public, max-age=3, s-maxage=5, stale-while-revalidate=15",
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
  res.headers.set(
    "Cache-Control",
    bundled.published
      ? "public, max-age=30, s-maxage=60, stale-while-revalidate=120"
      : "public, max-age=3, s-maxage=5, stale-while-revalidate=15",
  );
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
