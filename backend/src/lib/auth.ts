import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import type { Context, Next } from "hono";
import { env } from "./env.js";
import { prisma } from "./prisma.js";

export type AuthRole = "superadmin" | "polling_officer";

export type AuthSession = {
  role: AuthRole;
  username: string;
  officerId?: string;
};

const encoder = new TextEncoder();

function secretKey() {
  return encoder.encode(env.jwtSecret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signToken(session: AuthSession): Promise<string> {
  return new SignJWT({
    role: session.role,
    username: session.username,
    officerId: session.officerId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.username)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(secretKey());
}

export async function verifyToken(token: string): Promise<AuthSession> {
  const { payload } = await jwtVerify(token, secretKey());
  const role = payload.role as AuthRole;
  const username = String(payload.username ?? payload.sub ?? "");
  if (!role || !username) {
    throw new Error("Invalid token payload");
  }
  return {
    role,
    username,
    officerId:
      typeof payload.officerId === "string" ? payload.officerId : undefined,
  };
}

export async function authenticateAdmin(
  username: string,
  password: string,
): Promise<AuthSession | { error: string }> {
  if (
    username === env.superadminUsername &&
    password === env.superadminPassword
  ) {
    return { role: "superadmin", username };
  }

  const officer = await prisma.pollingOfficer.findUnique({
    where: { username },
  });
  if (!officer) {
    return { error: "Invalid username or password" };
  }
  if (officer.status !== "approved") {
    return {
      error: "Account is pending approval by Election Chairman.",
    };
  }
  const ok = await verifyPassword(password, officer.passwordHash);
  if (!ok) {
    return { error: "Invalid username or password" };
  }
  return {
    role: "polling_officer",
    username: officer.username,
    officerId: officer.id,
  };
}

function bearer(c: Context): string | null {
  const header = c.req.header("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match?.[1]?.trim() || null;
}

export async function requireAuth(c: Context, next: Next) {
  const token = bearer(c);
  if (!token) {
    return c.json({ error: "Missing Authorization Bearer token" }, 401);
  }
  try {
    const session = await verifyToken(token);
    c.set("session", session);
    await next();
  } catch {
    return c.json({ error: "Invalid or expired token" }, 401);
  }
}

export async function requireSuperadmin(c: Context, next: Next) {
  const session = c.get("session") as AuthSession | undefined;
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  if (session.role !== "superadmin") {
    return c.json({ error: "Superadmin required" }, 403);
  }
  await next();
}
