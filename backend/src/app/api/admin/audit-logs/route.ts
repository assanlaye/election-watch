import { NextRequest } from "next/server";

import { requireAuth } from "@/lib/auth";
import { preflight, withCors } from "@/lib/cors";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rateLimit";
import { clientIp } from "@/lib/audit";

export function OPTIONS(req: NextRequest) {
  return preflight(req);
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ["chairman"]);
  if (auth instanceof Response) return withCors(req, auth);

  const ip = clientIp(req.headers) || auth.userId;
  const limited = rateLimit(`audit:${ip}`, 30, 60_000);
  if (!limited.ok) {
    return withCors(
      req,
      Response.json(
        { error: "Too many requests" },
        {
          status: 429,
          headers: { "Retry-After": String(limited.retryAfterSec) },
        },
      ),
    );
  }

  const { searchParams } = new URL(req.url);
  const format = searchParams.get("format") || "json";
  const limit = Math.min(Number(searchParams.get("limit") || 200), 2000);

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  if (format === "csv") {
    const header = [
      "id",
      "createdAt",
      "actorUsername",
      "action",
      "entityType",
      "entityId",
      "summary",
      "ip",
    ];
    const lines = [
      header.join(","),
      ...logs.map((l) =>
        [
          l.id,
          l.createdAt.toISOString(),
          csv(l.actorUsername),
          csv(l.action),
          csv(l.entityType),
          csv(l.entityId),
          csv(l.summary),
          csv(l.ip),
        ].join(","),
      ),
    ];
    return withCors(
      req,
      new Response(lines.join("\n"), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="audit-logs.csv"',
        },
      }),
    );
  }

  return withCors(req, Response.json({ logs }));
}

function csv(value: string | null | undefined) {
  const v = value ?? "";
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
