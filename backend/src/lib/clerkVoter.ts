import { verifyToken } from "@clerk/backend";
import { NextRequest } from "next/server";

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
