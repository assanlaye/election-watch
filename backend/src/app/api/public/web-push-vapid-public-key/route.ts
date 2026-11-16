import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Public VAPID key for browser PushManager.subscribe. */
export async function GET(req: NextRequest) {
  const publicKey = process.env.VAPID_PUBLIC_KEY?.trim() || "";
  if (!publicKey) {
    return withCors(
      req,
      Response.json(
        { error: "Web Push is not configured" },
        { status: 503 },
      ),
    );
  }

  return withCors(
    req,
    Response.json({
      publicKey,
      subject: process.env.VAPID_SUBJECT?.trim() || null,
    }),
  );
}
