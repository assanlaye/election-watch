import { HOME_ASSOCIATIONS } from "@/constants/homeAssociations";
import { getHomeUnitRecord, setHomeUnit } from "@/lib/storage";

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
  id: string;
  unsafeMetadata?: Record<string, unknown> | null;
  update: (params: {
    unsafeMetadata: Record<string, unknown>;
  }) => Promise<unknown>;
};

/**
 * The student's confirmed association, or null when they still have to choose.
 *
 * 1) The choice saved on the account always wins.
 * 2) Otherwise use a choice this student made on this device, including one
 *    made just before signing in, which now becomes theirs.
 * 3) Never use a choice that belongs to another student.
 *
 * Pass `clerkHome: undefined` while the account is still loading; a choice made
 * before sign-in is then left alone, because the account may already have one.
 */
export async function resolveHomeUnit({
  userId,
  clerkHome,
}: {
  userId: string | null | undefined;
  clerkHome?: string | null;
}): Promise<string | null> {
  const record = await getHomeUnitRecord();
  const local = normalizeHomeUnit(record?.code);
  if (!userId) return local;

  const fromClerk = normalizeHomeUnit(clerkHome);
  if (fromClerk) {
    if (local !== fromClerk || record?.ownerId !== userId) {
      await setHomeUnit(fromClerk, userId);
    }
    return fromClerk;
  }
  if (!local) return null;
  if (record?.ownerId === userId) return local;
  if (record?.ownerId === null && clerkHome === null) {
    await setHomeUnit(local, userId);
    return local;
  }
  return null;
}

/** Save a confirmed choice. An association the student already has is kept. */
export async function saveHomeUnit(
  code: string,
  user?: ClerkUserLike | null,
): Promise<string | null> {
  const chosen = normalizeHomeUnit(code);
  if (!chosen) return null;
  if (!user) {
    await setHomeUnit(chosen, null);
    return chosen;
  }

  const clerkHome = homeUnitFromClerkMetadata(user.unsafeMetadata);
  const record = await getHomeUnitRecord();
  const own =
    record?.ownerId === user.id ? normalizeHomeUnit(record.code) : null;
  const final = clerkHome ?? own ?? chosen;
  await setHomeUnit(final, user.id);
  await backfillHomeUnitToClerk(user);
  return final;
}

/** Clerk replaces the whole metadata object, so updates must not overlap. */
let profileUpdates: Promise<unknown> = Promise.resolve();

export function runProfileUpdate<T>(task: () => Promise<T>): Promise<T> {
  const next = profileUpdates.then(task, task);
  profileUpdates = next.catch(() => undefined);
  return next;
}

/** Copy this student's own choice to their account if it has none yet. */
export async function backfillHomeUnitToClerk(
  user: ClerkUserLike | null | undefined,
): Promise<void> {
  if (!user) return;
  try {
    await runProfileUpdate(async () => {
      if (homeUnitFromClerkMetadata(user.unsafeMetadata)) return;
      const record = await getHomeUnitRecord();
      const own =
        record?.ownerId === user.id ? normalizeHomeUnit(record.code) : null;
      if (!own) return;
      await user.update({
        unsafeMetadata: { ...(user.unsafeMetadata ?? {}), homeUnit: own },
      });
    });
  } catch {
    // Kept on this device under this student; retried next session.
  }
}
