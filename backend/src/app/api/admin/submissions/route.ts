import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Station vote submissions removed — use /api/admin/results/publish. */
export async function GET(req: NextRequest) {
  return withCors(
    req,
    Response.json(
      {
        error:
          "Officer vote submissions are no longer supported. Use Publish results.",
      },
      { status: 410 },
    ),
  );
}

export async function POST(req: NextRequest) {
  return withCors(
    req,
    Response.json(
      {
        error:
          "Officer vote submissions are no longer supported. Use Publish results.",
      },
      { status: 410 },
    ),
  );
}
