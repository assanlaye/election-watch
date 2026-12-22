import { createClerkClient, verifyToken } from "@clerk/backend";
import { NextRequest } from "next/server";

const UTG_EMAIL_DOMAIN = "utg.edu.gm";

const MAT_LEN = 8;

export function normalizeMatNumber(matNumber: string): string {
  return matNumber.replace(/\D/g, "");
}

export function isValidMatNumber(matNumber: string): boolean {
  return new RegExp(`^\\d{${MAT_LEN}}$`).test(normalizeMatNumber(matNumber));
}

/**
 * Pull 8-digit mat from a UTG email.
 * Accepts Clerk dev test addresses such as as12345678+clerk_test@utg.edu.gm.
 */
export function matFromUtgEmail(email: string): string | null {
  const m = email
    .trim()
    .toLowerCase()
    .match(/^([a-z]{2})(\d{8})(?:\+clerk_test)?@utg\.edu\.gm$/);
  return m?.[2] ?? null;
}

export function isUtgEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at < 1) return false;
  return normalized.slice(at + 1) === UTG_EMAIL_DOMAIN;
}

/**
 * One-ballot identity for the temporary UTG-email gate.
 * Student addresses keep `mat:` so a later roster restore still matches.
 */
export function utgVoterKey(email: string): string {
  const mat = matFromUtgEmail(email);
  if (mat) return `mat:${mat}`;
  return `email:${email.trim().toLowerCase()}`;
}

let clerk: ReturnType<typeof createClerkClient> | null = null;

function clerkApi() {
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey) return null;
  if (!clerk) clerk = createClerkClient({ secretKey });
  return clerk;
}

/**
 * Verified @utg.edu.gm address on the Clerk user.
 * Prefers the primary address. Fails closed when Clerk lookup is unavailable
 * or unsuccessful — session email claims and client input are not proof.
 */
export async function resolveVerifiedUtgEmail(
  identity: ClerkVoterIdentity,
): Promise<string | null> {
  const client = clerkApi();
  if (!client) return null;
  try {
    const user = await client.users.getUser(identity.userId);
    const verified = user.emailAddresses.filter(
      (entry) =>
        entry.verification?.status === "verified" &&
        isUtgEmail(entry.emailAddress),
    );
    const primary =
      verified.find((entry) => entry.id === user.primaryEmailAddressId) ??
      verified[0];
    if (primary) return primary.emailAddress.trim().toLowerCase();
    return null;
  } catch {
    return null;
  }
}

export type ClerkVoterIdentity = {
  userId: string;
  matNumber: string;
  email: string | null;
};

/**
 * Verify Clerk session JWT from Authorization Bearer and resolve mat number.
 */
export async function requireClerkVoter(
  req: NextRequest,
): Promise<ClerkVoterIdentity | Response> {
  const secretKey = process.env.CLERK_SECRET_KEY?.trim();
  if (!secretKey) {
    return Response.json(
      { error: "Clerk is not configured on the server" },
      { status: 503 },
    );
  }

  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }
  const token = header.slice(7).trim();
  if (!token) {
    return Response.json({ error: "Sign in required" }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await verifyToken(token, { secretKey })) as Record<
      string,
      unknown
    >;
  } catch {
    return Response.json(
      { error: "Invalid or expired session" },
      { status: 401 },
    );
  }

  const userId = typeof payload.sub === "string" ? payload.sub : "";
  if (!userId) {
    return Response.json({ error: "Invalid session" }, { status: 401 });
  }

  const email =
    typeof payload.email === "string"
      ? payload.email
      : typeof payload.primary_email_address === "string"
        ? payload.primary_email_address
        : null;

  // Mat is never taken from client input or writable Clerk metadata.
  // Callers must bind it from a Clerk-verified UTG email.
  return {
    userId,
    matNumber: "",
    email,
  };
}

/**
 * Mat may only be derived from a server-verified UTG email.
 * Client-supplied mat numbers are ignored even if a session is present.
 */
export function resolveMatNumber(
  identity: ClerkVoterIdentity,
  _clientMat?: string | null,
): string | null {
  void identity;
  void _clientMat;
  // Mat binding happens only after Clerk Backend API email verification.
  return null;
}
