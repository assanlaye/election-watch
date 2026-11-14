import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp } from "@/lib/audit";
import { requireClerkVoter } from "@/lib/clerkVoter";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

const bodySchema = z.object({
  homeUnit: z.string().min(1).max(32).optional(),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/**
 * After a new student completes Clerk sign-up, bump registeredVoters on the
 * open election(s) for their home association (e.g. ITCA).
 * Idempotent via audit marker entityId = electionId:clerkUserId.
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

  const now = new Date();
  const elections = await prisma.election.findMany({
    where: {
      status: "open",
      OR: [
        { type: { equals: homeUnit, mode: "insensitive" } },
        { title: { equals: homeUnit, mode: "insensitive" } },
      ],
      AND: [
        {
          OR: [{ closesAt: null }, { closesAt: { gt: now } }],
        },
      ],
    },
    select: { id: true, type: true, title: true, year: true },
  });

  let counted = 0;
  for (const election of elections) {
    const markerId = `${election.id}:${identity.userId}`;
    const already = await prisma.auditLog.findFirst({
      where: {
        action: "voter.app_signup",
        entityType: "AppSignup",
        entityId: markerId,
      },
      select: { id: true },
    });
    if (already) continue;

    await prisma.$transaction([
      prisma.election.update({
        where: { id: election.id },
        data: { registeredVoters: { increment: 1 } },
      }),
      prisma.auditLog.create({
        data: {
          action: "voter.app_signup",
          entityType: "AppSignup",
          entityId: markerId,
          summary: `App signup +1 registered voter (${homeUnit})`,
          afterJson: JSON.stringify({
            clerkUserId: identity.userId,
            homeUnit,
            electionId: election.id,
          }),
          unitCode: homeUnit,
          ip,
        },
      }),
    ]);
    counted += 1;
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
