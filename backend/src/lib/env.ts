/**
 * Runtime security environment checks.
 * Never log secret values. Build-time collection is skipped so `next build`
 * does not require production credentials.
 */

const WEAK_JWT_SECRETS = new Set([
  "dev-only-change-me-election-watch-jwt",
  "changeme",
  "secret",
  "jwt_secret",
  "JWT_SECRET",
]);

export function isProductionBuildPhase() {
  return process.env.NEXT_PHASE === "phase-production-build";
}

export function readJwtSecret(): string {
  return process.env.JWT_SECRET?.trim() ?? "";
}

export function assertStrongJwtSecret(secret = readJwtSecret()): string {
  if (!secret) {
    throw new Error("JWT_SECRET is required");
  }
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes");
  }
  if (WEAK_JWT_SECRETS.has(secret)) {
    throw new Error("JWT_SECRET is a known weak or default value");
  }
  return secret;
}

export function assertRuntimeSecurityEnv() {
  if (isProductionBuildPhase()) return;
  assertStrongJwtSecret();
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error("DATABASE_URL is required");
  }
  if (process.env.NODE_ENV === "production") {
    if (!process.env.CLERK_SECRET_KEY?.trim()) {
      throw new Error("CLERK_SECRET_KEY is required in production");
    }
  }
}

export function isLocalDatabaseUrl(url = process.env.DATABASE_URL ?? "") {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname === "localhost" ||
      parsed.hostname === "127.0.0.1" ||
      parsed.hostname === "::1"
    );
  } catch {
    return false;
  }
}
