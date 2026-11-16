import { NextRequest } from "next/server";

import { clientIp } from "@/lib/audit";
import {
  requireClerkVoter,
  resolveMatNumber,
  resolveVerifiedUtgEmail,
} from "@/lib/clerkVoter";
import { preflight, withCors } from "@/lib/cors";
import {
  electionRequiresEligibleVoters,
  TEMP_ALLOW_ANY_UTG_EMAIL,
} from "@/lib/eligibleVoterPolicy";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * GET ?electionId=…[&matNumber=…]
 * Returns whether this election requires an IEC roster and if the signed-in
 * student is on it. Grandfathered races return { required: false }.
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

  if (TEMP_ALLOW_ANY_UTG_EMAIL) {
    const identity = await requireClerkVoter(req);
    if (identity instanceof Response) return withCors(req, identity);
    const email = await resolveVerifiedUtgEmail(identity);
    if (!email) {
      return withCors(
        req,
        Response.json({
          electionId,
          required: true,
          registered: false,
          error: "not_utg_email",
          message: "Sign in with your @utg.edu.gm email to vote.",
        }),
      );
    }
    return withCors(
      req,
      Response.json({
        electionId,
        required: false,
        registered: true,
      }),
    );
  }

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

  const identity = await requireClerkVoter(req);
  if (identity instanceof Response) return withCors(req, identity);

  const clientMat = new URL(req.url).searchParams.get("matNumber");
  const mat = resolveMatNumber(identity, clientMat);
  if (!mat) {
    return withCors(
      req,
      Response.json({
        electionId,
        required: true,
        registered: false,
        error: "not_registered",
        message: "Could not resolve your mat number from your sign-in",
      }),
    );
  }

  const row = await prisma.eligibleVoter.findUnique({
    where: {
      electionId_matNumber: { electionId, matNumber: mat },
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
