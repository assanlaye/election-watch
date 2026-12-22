import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { effectiveElectionStatus, isVotingWindowOpen } from "../../../../../../shared/access";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * Student-facing election catalog for Home union/year filters.
 * Draft races stay admin-only until voting is opened.
 */
export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`public-elections:${ip}`, 60, 60_000);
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

  // Never list empty shells — students only see races with a candidate slate.
  const rows = await prisma.election.findMany({
    where: {
      status: { in: ["open", "closed"] },
      candidates: { some: {} },
    },
    orderBy: [{ updatedAt: "desc" }, { year: "desc" }],
    select: {
      id: true,
      title: true,
      year: true,
      type: true,
      status: true,
      closesAt: true,
      resultsPublishedAt: true,
    },
  });

  const now = Date.now();
  const elections = rows.map((e) => {
    const type = (e.type || e.title || "").trim();
    // Voting availability is derived from lifecycle status and closing time.
    const votingOpen = isVotingWindowOpen(e.status, e.closesAt, now);
    return {
      id: e.id,
      title: e.title,
      year: e.year,
      type,
      status: effectiveElectionStatus(e.status, e.closesAt, now),
      closesAt: e.closesAt?.toISOString() ?? null,
      votingOpen,
    };
  });

  const res = Response.json({ elections });
  res.headers.set(
    "Cache-Control",
    "public, max-age=10, s-maxage=30, stale-while-revalidate=60",
  );
  return withCors(req, res);
}
