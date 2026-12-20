import { createHash, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";

import { assertStrongJwtSecret } from "@/lib/env";
import { withDb } from "@/lib/prisma";
import type { AdminRole } from "@prisma/client";

export type SessionPayload = {
  sub: string;
  username: string;
  role: AdminRole;
};

function jwtSecretBytes() {
  return new TextEncoder().encode(assertStrongJwtSecret());
}

function isAdminRole(value: unknown): value is AdminRole {
  return value === "chairman" || value === "unit_admin";
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function signSession(payload: SessionPayload, expiresIn = "12h") {
  return new SignJWT({
    username: payload.username,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(jwtSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecretBytes(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.username !== "string") return null;
    if (!isAdminRole(payload.role)) return null;
    if (typeof payload.exp !== "number") return null;
    return {
      sub: payload.sub,
      username: payload.username,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export function getBearerToken(req: NextRequest) {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

export async function requireAuth(
  req: NextRequest,
  roles?: AdminRole[],
): Promise<{ session: SessionPayload; userId: string } | Response> {
  const token = getBearerToken(req);
  if (!token) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const session = await verifySessionToken(token);
  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (roles && !roles.includes(session.role)) {
    return Response.json({ error: "Forbidden" }, { status: 403 });
  }
  const user = await withDb((db) =>
    db.adminUser.findUnique({
      where: { id: session.sub },
      select: { id: true, isActive: true },
    }),
  );
  if (!user || !user.isActive) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return { session, userId: user.id };
}

/** Stable opaque hash for demos — never store mat numbers next to votes. */
export function hashVoterKey(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function safeEqualString(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}
