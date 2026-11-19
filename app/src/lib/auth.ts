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
 * Strip legacy Clerk test-inbox aliases so OTPs always go to the real mailbox.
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
