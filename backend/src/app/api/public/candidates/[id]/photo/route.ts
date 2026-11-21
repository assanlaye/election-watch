import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";
import {
  seedPhotoFor,
  UNKNOWN_AVATAR,
} from "@/lib/candidatePhotos";
import { prisma } from "@/lib/prisma";
import { mediaResponse } from "@/lib/publicMedia";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const candidate = await prisma.candidate.findUnique({
    where: { id },
    select: { photoUrl: true, name: true },
  });

  const stored = candidate?.photoUrl?.trim();
  if (stored) {
    return mediaResponse(req, stored, "image/jpeg");
  }

  // No upload — fall back to bundled portrait or unknown avatar (never 404).
  const fallback =
    (candidate?.name ? seedPhotoFor(candidate.name) : null) || UNKNOWN_AVATAR;
  return withCors(req, Response.redirect(new URL(fallback, req.url), 302));
}
