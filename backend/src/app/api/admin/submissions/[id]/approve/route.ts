import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function POST(req: NextRequest) {
  return withCors(
    req,
    Response.json(
      { error: "Officer submissions are no longer supported" },
      { status: 410 },
    ),
  );
}
