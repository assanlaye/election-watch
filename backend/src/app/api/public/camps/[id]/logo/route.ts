import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { mediaResponse } from "@/lib/publicMedia";
import { partyProfileSrc } from "@/marble-admin/admin/candidateFormUtils";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const camp = await prisma.partyCamp.findUnique({
    where: { id },
    select: { logoDataUrl: true, name: true },
  });

  const stored = camp?.logoDataUrl?.trim();
  if (stored) {
    return mediaResponse(req, stored, "image/png");
  }

  // No uploaded logo — use bundled Alliance/Coalition art when available.
  const fallback = camp?.name ? partyProfileSrc(camp.name) : null;
  if (fallback) {
    return withCors(req, Response.redirect(new URL(fallback, req.url), 302));
  }

  // Association / Independent with no logo: tiny transparent PNG (no broken icon).
  const pixel = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO5W5X8AAAAASUVORK5CYII=",
    "base64",
  );
  return withCors(
    req,
    new Response(pixel, {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=3600",
      },
    }),
  );
}
