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
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`public:${ip}`, 120, 60_000);
  if (!limited.ok) {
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
  const bundled = fresh
    ? await buildAppData({ electionId, year, type, fresh: true })
    : await cacheGetOrSet(cacheKey, 8_000, () =>
        buildAppData({ electionId, year, type }),
      );

  if (!bundled) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const etag = appDataEtag(bundled.data);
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
    return withCors(req, notModified);
  }

  const res = Response.json({ data: bundled.data, source: "api" });
  res.headers.set("ETag", etag);
  res.headers.set(
    "Cache-Control",
    bundled.published
      ? "public, max-age=30, s-maxage=60, stale-while-revalidate=120"
      : "public, max-age=3, s-maxage=5, stale-while-revalidate=15",
  );
  return withCors(req, res);
}
