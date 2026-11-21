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
  if (!homeUnit) {
    return withCors(
      req,
      Response.json(
        { ok: true, counted: 0, reason: "home_unit_required" },
        { status: 200 },
      ),
    );
  }

  const elections = await findOpenElectionsForHomeUnit(homeUnit);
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

  return withCors(
    req,
    Response.json({
      ok: true,
      counted,
      homeUnit,
      elections: elections.map((e) => e.id),
    }),
  );
}
