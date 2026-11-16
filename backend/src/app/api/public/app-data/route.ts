import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  aggregateLiveTallies,
  findElectionForPublic,
  latestRelease,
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
    const snap = JSON.parse(raw) as Partial<UserAppData>;
    const votesByCandidate: Record<string, number> = {};
    for (const c of snap.candidates ?? []) {
      if (c?.id) votesByCandidate[c.id] = Number(c.votes) || 0;
    }
    return {
      votesByCandidate,
      totalsByStationName: snap.approvedStationVoteTotalsByName ?? {},
      totalsByStationId: {},
      ballotCount: Number(snap.recordedTotalVotes) || 0,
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
  const revealVotes = published || election.status === "open";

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
        const release = await latestRelease(election.id);
        const fromRelease = talliesFromSnapshot(release?.snapshotJson);
        tallies = fromRelease ?? (await aggregateLiveTallies(election.id));
      }
    } else {
      // Live race: aggregate in SQL (never load every ballot into Node).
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
