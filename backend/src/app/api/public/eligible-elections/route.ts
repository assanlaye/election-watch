import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { findEligibleOpenElections } from "@/lib/electionLogic";
import { rateLimit } from "@/lib/rateLimit";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Open elections a student may cast in: UTGSU + confirmed homeUnit. */
export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`eligible:${ip}`, 120, 60_000);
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

  const homeUnit = new URL(req.url).searchParams.get("homeUnit");
  const elections = await findEligibleOpenElections(homeUnit);
  const res = Response.json({
    homeUnit: homeUnit || null,
    elections: elections.map((e) => ({
      id: e.id,
      title: e.title,
      year: e.year,
      type: e.type,
      status: e.status,
      closesAt: e.closesAt,
      votingOpen:
        e.status === "open" &&
        (!e.closesAt || e.closesAt.getTime() > Date.now()) &&
        !e.resultsPublishedAt,
    })),
  });
  res.headers.set(
    "Cache-Control",
    "public, max-age=10, s-maxage=30, stale-while-revalidate=60",
  );
  return withCors(req, res);
}
