import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { requireVerifiedVoter, voterRosterEligibility } from "@/lib/voterIdentity";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * GET ?electionId=…
 * Returns whether this election requires an IEC roster and if the signed-in
 * student is eligible. Client mat numbers are ignored.
 */
export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`eligibility:${ip}`, 120, 60_000);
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

  const electionId = new URL(req.url).searchParams.get("electionId")?.trim();
  if (!electionId) {
    return withCors(
      req,
      Response.json({ error: "electionId is required" }, { status: 400 }),
    );
  }

  const election = await prisma.election.findUnique({
    where: { id: electionId },
    select: { id: true, requiresEligibleVoters: true },
  });
  if (!election) {
    return withCors(
      req,
      Response.json({ error: "Election not found" }, { status: 404 }),
    );
  }

  const voter = await requireVerifiedVoter(req);
  if (voter instanceof Response) return withCors(req, voter);

  const eligibility = await voterRosterEligibility(election, voter);
  return withCors(
    req,
    Response.json({
      electionId,
      ...eligibility,
      ...(!eligibility.registered && { error: "not_registered" }),
    }, { headers: { "Cache-Control": "private, no-store" } }),
  );
}
