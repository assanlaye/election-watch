import { NextRequest } from "next/server";

import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Published results are permanent — unpublish is not allowed. */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);

  return withCors(
    req,
    Response.json(
      {
        error:
          "Published results cannot be unpublished. Publish is permanent.",
      },
      { status: 403 },
    ),
  );
}
