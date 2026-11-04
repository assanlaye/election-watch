import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Polling officers removed — votes are cast online by students. */
export async function GET(req: NextRequest) {
  return withCors(
    req,
    Response.json(
      { error: "Polling officers are no longer supported" },
      { status: 410 },
    ),
  );
}

export async function POST(req: NextRequest) {
  return withCors(
    req,
    Response.json(
      { error: "Polling officers are no longer supported" },
      { status: 410 },
    ),
  );
}
