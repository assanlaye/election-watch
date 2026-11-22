import { HOME_ASSOCIATIONS } from "@/constants/homeAssociations";
import { getHomeUnit, setHomeUnit } from "@/lib/storage";

export function normalizeHomeUnit(
  value: string | null | undefined,
): string | null {
  const code = (value || "").trim().toUpperCase();
  if (!code) return null;
  const match = HOME_ASSOCIATIONS.find(
    (a) => a.code.trim().toUpperCase() === code,
  );
  return match ? match.code : null;
}

/** Read home association from Clerk unsafeMetadata. */
export function homeUnitFromClerkMetadata(
  metadata: Record<string, unknown> | null | undefined,
): string | null {
  if (!metadata) return null;
  const raw = metadata.homeUnit;
  if (typeof raw === "string") return normalizeHomeUnit(raw);
  if (typeof raw === "number") return normalizeHomeUnit(String(raw));
  return null;
}

type ClerkUserLike = {
  unsafeMetadata?: Record<string, unknown> | null;
  update: (params: {
    unsafeMetadata: Record<string, unknown>;
  }) => Promise<unknown>;
};

/**
 * Local cache first; if empty, restore from Clerk and write AsyncStorage.
 * Association is chosen once and sticks to the signed-in user.
 */
export async function resolveAndCacheHomeUnit(opts?: {
  clerkHome?: string | null;
}): Promise<string | null> {
  const local = normalizeHomeUnit(await getHomeUnit());
  if (local) return local;
  const fromClerk = normalizeHomeUnit(opts?.clerkHome);
  if (fromClerk) {
    await setHomeUnit(fromClerk);
    return fromClerk;
  }
  return null;
}

/** Persist association locally and on the Clerk user profile. */
export async function saveHomeUnit(
  code: string,
  user?: ClerkUserLike | null,
): Promise<string | null> {
  const normalized = normalizeHomeUnit(code);
  if (!normalized) return null;
  await setHomeUnit(normalized);
  if (user) {
    try {
      await user.update({
        unsafeMetadata: {
          ...(user.unsafeMetadata ?? {}),
          homeUnit: normalized,
        },
      });
    } catch {
      // Local persist still succeeded — retry on next session via backfill.
    }
  }
  return normalized;
}

/** If device has home but Clerk does not, copy it onto the user once. */
export async function backfillHomeUnitToClerk(
  user: ClerkUserLike | null | undefined,
): Promise<void> {
  if (!user) return;
  const clerkHome = homeUnitFromClerkMetadata(user.unsafeMetadata ?? undefined);
  if (clerkHome) return;
  const local = normalizeHomeUnit(await getHomeUnit());
  if (!local) return;
  try {
    await user.update({
      unsafeMetadata: {
        ...(user.unsafeMetadata ?? {}),
        homeUnit: local,
      },
    });
  } catch {
    // Non-blocking
  }
}
