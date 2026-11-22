import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp } from "@/lib/audit";
import {
  ensureAppSignupCounted,
  findOpenElectionsForHomeUnit,
} from "@/lib/appSignup";
import { requireClerkVoter } from "@/lib/clerkVoter";
import { preflight, withCors } from "@/lib/cors";
import { rateLimit } from "@/lib/rateLimit";
import { cacheDel } from "@/lib/ttlCache";

const bodySchema = z.object({
  homeUnit: z.string().min(1).max(32).optional(),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * After a new student completes Clerk sign-up, bump registeredVoters on open
 * home-association + UTGSU elections. Count = app accounts, not ballots.
 */
export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`app-signup:${ip}`, 20, 60_000);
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

  const identity = await requireClerkVoter(req);
  if (identity instanceof Response) return withCors(req, identity);

  const json = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const homeUnit = parsed.data.homeUnit?.trim().toUpperCase() || null;

  // With a home association: count that race + open UTGSU.
  // Without one yet: still count open UTGSU so account creation is never missed.
  const elections = homeUnit
    ? await findOpenElectionsForHomeUnit(homeUnit)
    : await findOpenElectionsForHomeUnit("UTGSU");

  let counted = 0;
  for (const election of elections) {
    const applied = await ensureAppSignupCounted({
      electionId: election.id,
      clerkUserId: identity.userId,
      homeUnit,
      ip,
    });
    if (applied) counted += 1;
  }

  if (counted > 0) {
    cacheDel("app-data:");
  }

  return withCors(
    req,
    Response.json({
      ok: true,
      counted,
      homeUnit,
      elections: elections.map((e) => e.id),
      reason: elections.length ? undefined : "no_open_elections",
    }),
  );
}
