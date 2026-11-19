import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  aggregateLiveTallies,
  findElectionForPublic,
  latestReleaseSnapshot,
  projectUserAppData,
  type Tallies,
  type UserAppData,
} from "@/lib/electionLogic";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

function emptyTallies(): Tallies {
  return {
    votesByCandidate: {},
    totalsByStationName: {},
    totalsByStationId: {},
    ballotCount: 0,
    includedBallotIds: [],
  };
}

function talliesFromSnapshot(raw: string | null | undefined): Tallies | null {
  if (!raw?.trim()) return null;
  try {
    const snap = JSON.parse(raw) as Partial<UserAppData> & {
      ballotCount?: number;
    };
    const votesByCandidate: Record<string, number> = {};
    for (const c of snap.candidates ?? []) {
      if (c?.id) votesByCandidate[c.id] = Number(c.votes) || 0;
    }
    const ballotCount =
      Number(snap.recordedTotalVotes) || Number(snap.ballotCount) || 0;
    const hasCandidateVotes = Object.keys(votesByCandidate).length > 0;
    // Incomplete / legacy snapshots (e.g. only { ballotCount }) must not
    // short-circuit the live aggregate fallback — that zeroed the UI.
    if (!hasCandidateVotes) return null;
    return {
      votesByCandidate,
      totalsByStationName: snap.approvedStationVoteTotalsByName ?? {},
      totalsByStationId: {},
      ballotCount: ballotCount || Object.values(votesByCandidate).reduce((a, b) => a + b, 0),
      includedBallotIds: [],
    };
  } catch {
    return null;
  }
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
  // Slim include: no PDF/logo blobs. Position typos are canonicalized in projection.
  const election = await findElectionForPublic({
    electionId: searchParams.get("electionId"),
    year: searchParams.get("year"),
    type: searchParams.get("type") || searchParams.get("unit"),
    slim: true,
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const published = Boolean(election.resultsPublishedAt);
  // Open = live; closed/published = show tallies (never blank a closed race).
  // Draft stays hidden.
  const revealVotes =
    published ||
    election.status === "open" ||
    election.status === "closed";

  let tallies = emptyTallies();
  if (revealVotes) {
    if (published) {
      // Slim election load omits snapshot — fetch only that scalar when published.
      const snapRow = await prisma.election.findUnique({
        where: { id: election.id },
        select: { resultsSnapshotJson: true },
      });
      const fromElection = talliesFromSnapshot(snapRow?.resultsSnapshotJson);
      if (fromElection) {
        tallies = fromElection;
      } else {
        const release = await latestReleaseSnapshot(election.id);
        const fromRelease = talliesFromSnapshot(release?.snapshotJson);
        // Bad/legacy snapshot → live SQL aggregate so totals never flash to 0.
        tallies = fromRelease ?? (await aggregateLiveTallies(election.id));
      }
    } else {
      // Open or closed-but-unpublished: aggregate ballots in SQL.
      tallies = await aggregateLiveTallies(election.id);
    }
  }

  const data = projectUserAppData(election, tallies, {
    published,
    revealVotes,
  });

  const res = Response.json({ data, source: "api" });
  // Short cache — cuts refresh storms without serving stale live tallies for long.
  res.headers.set(
    "Cache-Control",
    published
      ? "public, max-age=30, s-maxage=60, stale-while-revalidate=120"
      : "public, max-age=3, s-maxage=5, stale-while-revalidate=15",
  );
  return withCors(req, res);
}
