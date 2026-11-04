import { NextRequest } from "next/server";

import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);

  const user = await prisma.adminUser.findUnique({
    where: { id: auth.userId },
    select: {
      id: true,
      username: true,
      role: true,
      isActive: true,
    },
  });

  return withCors(req, Response.json({ user }));
}
