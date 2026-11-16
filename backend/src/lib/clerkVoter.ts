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
 * Accepts Clerk dev test addresses: as222629+clerk_test@utg.edu.gm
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
 * Prefers the primary address. Falls back to an email claim on the session
 * token only when the Clerk user lookup fails.
 */
export async function resolveVerifiedUtgEmail(
  identity: ClerkVoterIdentity,
): Promise<string | null> {
  const client = clerkApi();
  if (client) {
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
      // Session claim below, if the token actually carries an email.
    }
  }

  if (identity.email && isUtgEmail(identity.email)) {
    return identity.email.trim().toLowerCase();
  }
  return null;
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

  const meta =
    payload.unsafeMetadata &&
    typeof payload.unsafeMetadata === "object" &&
    !Array.isArray(payload.unsafeMetadata)
      ? (payload.unsafeMetadata as Record<string, unknown>)
      : payload.metadata &&
          typeof payload.metadata === "object" &&
          !Array.isArray(payload.metadata)
        ? (payload.metadata as Record<string, unknown>)
        : {};

  let mat =
    typeof meta.matNumber === "string"
      ? normalizeMatNumber(meta.matNumber)
      : "";

  const email =
    typeof payload.email === "string"
      ? payload.email
      : typeof payload.primary_email_address === "string"
        ? payload.primary_email_address
        : null;

  if (!isValidMatNumber(mat) && email) {
    mat = matFromUtgEmail(email) ?? "";
  }

  // Session JWT may omit custom metadata — accept mat from client only after
  // verify; callers that need mat must pass it when JWT lacks it.
  return {
    userId,
    matNumber: isValidMatNumber(mat) ? mat : "",
    email,
  };
}

/**
 * Resolve mat from verified Clerk identity, falling back to client-supplied mat
 * only when JWT lacked metadata (still requires valid session).
 */
export function resolveMatNumber(
  identity: ClerkVoterIdentity,
  clientMat?: string | null,
): string | null {
  if (isValidMatNumber(identity.matNumber)) return identity.matNumber;
  if (clientMat && isValidMatNumber(clientMat)) {
    return normalizeMatNumber(clientMat);
  }
  if (identity.email) {
    const fromEmail = matFromUtgEmail(identity.email);
    if (fromEmail) return fromEmail;
  }
  return null;
}
