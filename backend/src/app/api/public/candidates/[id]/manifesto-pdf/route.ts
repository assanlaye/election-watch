import { NextRequest } from "next/server";

import { preflight } from "@/lib/cors";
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
    select: { manifestoPdfDataUrl: true },
  });
  return mediaResponse(req, candidate?.manifestoPdfDataUrl, "application/pdf");
}
