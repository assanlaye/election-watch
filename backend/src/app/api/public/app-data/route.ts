import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import {
  findElectionForPublic,
  latestRelease,
  loadBallots,
  projectUserAppData,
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
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "No election found" }, { status: 404 }),
    );
  }

  const published = Boolean(election.resultsPublishedAt);
  const ballots = published ? await loadBallots(election.id) : [];
  const release = published ? await latestRelease(election.id) : null;
  const tallies = talliesFromRelease(ballots, release);
  const data = projectUserAppData(election, tallies, { published });

  return withCors(req, Response.json({ data, source: "api" }));
}
