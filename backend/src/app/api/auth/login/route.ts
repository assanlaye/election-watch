import { NextRequest } from "next/server";
import { z } from "zod";

import { writeAudit, clientIp } from "@/lib/audit";
import { signSession, verifyPassword } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { isUniversityAdmin, loadAssignments } from "@/lib/orgAccess";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";

const bodySchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers) || "unknown";
  const limited = rateLimit(`login:${ip}`, 20, 60_000);
  if (!limited.ok) {
    return withCors(
      req,
      Response.json(
        { error: "Too many attempts" },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSec) },
        },
      ),
    );
  }

  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return withCors(
      req,
      Response.json({ error: "Invalid credentials payload" }, { status: 400 }),
    );
  }

  const user = await prisma.adminUser.findUnique({
    where: { username: parsed.data.username },
  });
  if (!user || !user.isActive) {
    return withCors(
      req,
      Response.json({ error: "Invalid username or password" }, { status: 401 }),
    );
  }

  const ok = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!ok) {
    return withCors(
      req,
      Response.json({ error: "Invalid username or password" }, { status: 401 }),
    );
  }

  const assignments = await loadAssignments(user.id);
  if (assignments.length === 0) {
    return withCors(
      req,
      Response.json(
        { error: "No active organization assignment for this account" },
        { status: 403 },
      ),
    );
  }

  const token = await signSession({
    sub: user.id,
    username: user.username,
    role: user.role,
  });

  const activeUnitCode = assignments[0]!.unitCode;

  await writeAudit({
    actorId: user.id,
    actorUsername: user.username,
    action: "auth.login",
    entityType: "AdminUser",
    entityId: user.id,
    summary: `IEC ${user.role} signed in`,
    unitCode: activeUnitCode,
    ip,
  });

  return withCors(
    req,
    Response.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        isUniversityAdmin: isUniversityAdmin(user.role, assignments),
        activeUnitCode,
        assignments,
      },
    }),
  );
}
