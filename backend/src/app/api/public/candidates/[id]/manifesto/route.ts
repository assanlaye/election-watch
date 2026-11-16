import { NextRequest } from "next/server";

import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

/** Full manifesto text for candidate detail — kept off the bulk app-data payload. */
export async function GET(req: NextRequest, routeCtx: Ctx) {
  const { id } = await routeCtx.params;
  const candidate = await prisma.candidate.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      manifesto: true,
      shortManifesto: true,
    },
  });
  if (!candidate) {
    return withCors(
      req,
      Response.json({ error: "Candidate not found" }, { status: 404 }),
    );
  }

  const res = Response.json({
    id: candidate.id,
    name: candidate.name,
    manifesto: candidate.manifesto?.trim() || candidate.shortManifesto || "",
    shortManifesto: candidate.shortManifesto || "",
  });
  res.headers.set(
    "Cache-Control",
    "public, max-age=60, s-maxage=120, stale-while-revalidate=300",
  );
  return withCors(req, res);
}
