import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  findElectionForPublic,
  latestRelease,
  loadBallots,
  projectUserAppData,
  tallyBallots,
  talliesFromRelease,
} from "@/lib/electionLogic";
import { rateLimit } from "@/lib/rateLimit";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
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
  const election = await findElectionForPublic({
    electionId: searchParams.get("electionId"),
    year: searchParams.get("year"),
    type: searchParams.get("type") || searchParams.get("unit"),
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const published = Boolean(election.resultsPublishedAt);
  // Live open races expose running tallies; drafts stay hidden until publish.
  const revealVotes = published || election.status === "open";
  const ballots = revealVotes ? await loadBallots(election.id) : [];
  const tallies = published
    ? talliesFromRelease(ballots, await latestRelease(election.id))
    : tallyBallots(ballots, {
        stationIds: null,
        maxBallots: null,
        perStationCaps: null,
      });
  const data = projectUserAppData(election, tallies, {
    published,
    revealVotes,
  });

  return withCors(req, Response.json({ data, source: "api" }));
}
