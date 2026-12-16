/** Official UTG student email domain. */
export const UTG_EMAIL_DOMAIN = "utg.edu.gm";

export function isUtgEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return normalized.endsWith(`@${UTG_EMAIL_DOMAIN}`);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Clerk development instances stop sending mail after 100 emails per month.
 * A `+clerk_test` address is not delivered, and the verification code is always
 * {@link CLERK_TEST_OTP}. https://clerk.com/docs/guides/development/testing/test-emails-and-phones
 *
 * Production (`pk_live_`) always uses the real student inbox + emailed OTP.
 * Test-inbox aliases are only used when the publishable key is `pk_test_`.
 */
export const CLERK_TEST_OTP = "424242";

export function isClerkTestInstance(): boolean {
  const key = (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "").trim();
  // Fail closed for production: only explicit pk_test_ enables test inboxes.
  return key.startsWith("pk_test_");
}

/** True when the app is wired to Clerk production (real email OTP). */
export function isClerkLiveInstance(): boolean {
  return (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "")
    .trim()
    .startsWith("pk_live_");
}

/** `as222629@utg.edu.gm` → `as222629+clerk_test@utg.edu.gm` */
export function toClerkTestEmail(email: string): string {
  const normalized = normalizeEmail(email);
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return normalized;
  const local = normalized.slice(0, at).replace(/\+clerk_test$/i, "");
  const domain = normalized.slice(at + 1);
  return `${local}+clerk_test@${domain}`;
}

/**
 * Strip Clerk test-inbox aliases for display / production use.
 * `as222629+clerk_test@utg.edu.gm` → `as222629@utg.edu.gm`
 */
export function toProductionEmail(email: string): string {
  const normalized = normalizeEmail(email);
  const at = normalized.lastIndexOf("@");
  if (at <= 0) return normalized;
  const local = normalized.slice(0, at).replace(/\+clerk_test$/i, "");
  const domain = normalized.slice(at + 1);
  return `${local}@${domain}`;
}

function collectClerkErrorText(error: unknown): string {
  const chunks: string[] = [];
  const visit = (value: unknown, depth: number) => {
    if (depth > 4 || value == null) return;
    if (typeof value === "string") {
      chunks.push(value);
      return;
    }
    if (typeof value !== "object") return;
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
      return;
    }
    const record = value as Record<string, unknown>;
    for (const key of ["message", "longMessage", "code"]) {
      if (typeof record[key] === "string") chunks.push(record[key] as string);
    }
    if (record.errors) visit(record.errors, depth + 1);
  };
  visit(error, 0);
  return chunks.join(" ");
}

/** True when Clerk rejected the send because the dev monthly email cap is full. */
export function isClerkDevEmailLimitError(error: unknown): boolean {
  const text = collectClerkErrorText(error);
  return (
    /monthly limit for email messages/i.test(text) ||
    /dev_monthly_email_limit_exceeded/i.test(text) ||
    /go\.clerk\.com\/test-emails/i.test(text)
  );
}

/** Official mat length for UTG student IDs in this app. */
export const MAT_NUMBER_LENGTH = 8;

/** Digits only — mat numbers are numeric. */
export function normalizeMatNumber(matNumber: string): string {
  return matNumber.replace(/\D/g, "");
}

/** Digits only, capped to {@link MAT_NUMBER_LENGTH} — for controlled inputs. */
export function clampMatNumberInput(value: string): string {
  return normalizeMatNumber(value).slice(0, MAT_NUMBER_LENGTH);
}

/** Exactly 8 digits. */
export function isValidMatNumber(matNumber: string): boolean {
  return new RegExp(`^\\d{${MAT_NUMBER_LENGTH}}$`).test(
    normalizeMatNumber(matNumber),
  );
}

/**
 * Split full name into first + last (middle names ignored for email initials).
 * Requires at least two words.
 */
export function parseStudentName(
  fullName: string,
): { firstName: string; lastName: string } | null {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length < 2) return null;
  return {
    firstName: parts[0],
    lastName: parts[parts.length - 1],
  };
}

/**
 * Alassan Saine + 222629 → as222629@utg.edu.gm
 * First letter of first name + first letter of last name + mat + domain.
 */
export function buildUtgEmail(
  fullName: string,
  matNumber: string,
): string | null {
  const parsed = parseStudentName(fullName);
  const mat = normalizeMatNumber(matNumber);
  if (!parsed || !mat) return null;

  const a = parsed.firstName[0]?.toLowerCase();
  const b = parsed.lastName[0]?.toLowerCase();
  if (!a || !b || !/[a-z]/.test(a) || !/[a-z]/.test(b)) return null;

  return `${a}${b}${mat}@${UTG_EMAIL_DOMAIN}`;
}
