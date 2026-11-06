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
  token: z.string().min(20).max(512),
  platform: z.string().max(32).optional(),
  homeUnit: z.string().max(32).nullable().optional(),
  clerkUserId: z.string().max(128).nullable().optional(),
});

/** Register / refresh an Expo push token for announcement delivery. */
export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers) || "anon";
  const limited = rateLimit(`push-token:${ip}`, 60, 60_000);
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

  const token = parsed.data.token.trim();
  if (!token.startsWith("ExponentPushToken") && !token.startsWith("ExpoPushToken")) {
    return withCors(
      req,
      Response.json({ error: "Invalid Expo push token" }, { status: 400 }),
    );
  }

  const homeUnit = parsed.data.homeUnit?.trim()
    ? parsed.data.homeUnit.trim().toUpperCase()
    : null;

  const row = await prisma.devicePushToken.upsert({
    where: { token },
    create: {
      token,
      platform: parsed.data.platform?.trim() || "",
      homeUnit,
      clerkUserId: parsed.data.clerkUserId?.trim() || null,
      lastSeenAt: new Date(),
      isActive: true,
    },
    update: {
      platform: parsed.data.platform?.trim() || undefined,
      homeUnit,
      clerkUserId:
        parsed.data.clerkUserId === undefined
          ? undefined
          : parsed.data.clerkUserId?.trim() || null,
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
