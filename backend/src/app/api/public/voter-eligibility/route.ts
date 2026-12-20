import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { electionRequiresEligibleVoters } from "@/lib/eligibleVoterPolicy";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { requireVerifiedVoter } from "@/lib/voterIdentity";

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

  if (!electionRequiresEligibleVoters(election)) {
    return withCors(
      req,
      Response.json({
        electionId,
        required: false,
        registered: true,
      }),
    );
  }

  if (!voter.matNumber) {
    return withCors(
      req,
      Response.json({
        electionId,
        required: true,
        registered: false,
        error: "not_registered",
        message: "Could not resolve your mat number from your verified sign-in",
      }),
    );
  }

  const row = await prisma.eligibleVoter.findUnique({
    where: {
      electionId_matNumber: { electionId, matNumber: voter.matNumber },
    },
  });

  return withCors(
    req,
    Response.json({
      electionId,
      required: true,
      registered: Boolean(row),
      ...(row
        ? {}
        : {
            error: "not_registered",
            message:
              "You are signed in but not on the IEC registered voter list for this election",
          }),
    }),
  );
}
