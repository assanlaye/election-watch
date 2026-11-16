import { NextRequest } from "next/server";
import { z } from "zod";

import { clientIp } from "@/lib/audit";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

const schema = z.object({
  endpoint: z.string().url().max(2048),
  keys: z.object({
    p256dh: z.string().min(1).max(512),
    auth: z.string().min(1).max(512),
  }),
  homeUnit: z.string().max(32).nullable().optional(),
  clerkUserId: z.string().max(128).nullable().optional(),
  userAgent: z.string().max(512).optional(),
});

/** Register / refresh a browser Web Push subscription for announcement delivery. */
export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`web-push-sub:${ip}`, 60, 60_000);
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

  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: parsed.error.flatten() }, { status: 400 }),
    );
  }

  const endpoint = parsed.data.endpoint.trim();
  const homeUnit = parsed.data.homeUnit?.trim()
    ? parsed.data.homeUnit.trim().toUpperCase()
    : null;

  const row = await prisma.webPushSubscription.upsert({
    where: { endpoint },
    create: {
      endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      homeUnit,
      clerkUserId: parsed.data.clerkUserId?.trim() || null,
      userAgent: parsed.data.userAgent?.trim() || "",
      lastSeenAt: new Date(),
      isActive: true,
    },
    update: {
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      homeUnit,
      clerkUserId:
        parsed.data.clerkUserId === undefined
          ? undefined
          : parsed.data.clerkUserId?.trim() || null,
      userAgent: parsed.data.userAgent?.trim() || undefined,
      lastSeenAt: new Date(),
      isActive: true,
    },
  });

  return withCors(
    req,
    Response.json({
      ok: true,
      id: row.id,
      homeUnit: row.homeUnit,
    }),
  );
}
