import { isLocalDatabaseUrl } from "@/lib/env";

const WEAK_PASSWORDS = new Set([
  "admin123",
  "itca123",
  "ecomansa123",
  "soshsa123",
  "password",
  "password123",
  "changeme",
  "admin",
]);

export function assertStrongAdminPassword(password: string, label = "password") {
  const value = password.trim();
  if (value.length < 12) {
    throw new Error(`${label} must be at least 12 characters`);
  }
  if (WEAK_PASSWORDS.has(value.toLowerCase())) {
    throw new Error(`${label} matches a known default or weak password`);
  }
  return value;
}

export function requireEnvPassword(name: string): string {
  const value = process.env[name]?.trim() ?? "";
  if (!value) {
    throw new Error(`${name} is required`);
  }
  return assertStrongAdminPassword(value, name);
}

export function optionalEnvPassword(name: string): string | null {
  const value = process.env[name]?.trim() ?? "";
  if (!value) return null;
  return assertStrongAdminPassword(value, name);
}

/** Destructive seed/provision scripts must not touch remote databases by accident. */
export function assertSafeAdminProvisioningTarget() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DB_SEED !== "1") {
    throw new Error(
      "Refusing administrator provisioning in production without ALLOW_DB_SEED=1",
    );
  }
  if (
    !isLocalDatabaseUrl() &&
    process.env.ALLOW_REMOTE_DB_WRITE !== "1"
  ) {
    throw new Error(
      "Refusing administrator provisioning against a non-local database",
    );
  }
}

export function unitAdminProvisioningAllowed() {
  if (process.env.NODE_ENV === "production") {
    return process.env.ALLOW_DEV_ADMIN_ACCOUNTS === "1";
  }
  return true;
}
