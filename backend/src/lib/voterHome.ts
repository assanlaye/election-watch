import {
  HOME_ASSOCIATIONS,
  type HomeAssociationCode,
} from "@/lib/homeAssociations";

/** Known association code, or null. Unknown text is never accepted as a home. */
export function knownHome(value: unknown): HomeAssociationCode | null {
  if (typeof value !== "string") return null;
  const want = value.trim().toUpperCase();
  return HOME_ASSOCIATIONS.find((a) => a.code.toUpperCase() === want)?.code ?? null;
}

export type AccountHome = {
  /** Set by this server at the first vote. Students cannot edit it. */
  locked: HomeAssociationCode | null;
  /** Confirmed in the app. The student's own session can edit it. */
  confirmed: HomeAssociationCode | null;
};

export function accountHomeFromClerk(user: {
  publicMetadata?: unknown;
  unsafeMetadata?: unknown;
}): AccountHome {
  const read = (metadata: unknown) =>
    knownHome((metadata as { homeUnit?: unknown } | null | undefined)?.homeUnit);
  return {
    locked: read(user.publicMetadata),
    confirmed: read(user.unsafeMetadata),
  };
}

export type HomeDecision =
  | { ok: true; home: HomeAssociationCode }
  | { ok: false; status: 400 | 403; error: string; message: string };

/**
 * Which association this ballot counts under. The locked one wins, then the one
 * on the account; the app's claim is used only when the account has neither.
 * A different claim is refused rather than silently moved to another station.
 */
export function decideHome(account: AccountHome, claimed: unknown): HomeDecision {
  const claim = knownHome(claimed);
  if (typeof claimed === "string" && claimed.trim() && !claim) {
    return {
      ok: false,
      status: 400,
      error: "unknown_home_association",
      message: "That home association is not recognised.",
    };
  }
  const home = account.locked ?? account.confirmed ?? claim;
  if (!home) {
    return {
      ok: false,
      status: 400,
      error: "home_association_required",
      message: "Confirm your home association before voting.",
    };
  }
  if (claim && claim !== home) {
    return {
      ok: false,
      status: 403,
      error: "home_association_mismatch",
      message: `Your account's home association is ${home}. Close and reopen the app, then try again.`,
    };
  }
  return { ok: true, home };
}

type HomeStore = {
  read: (userId: string) => Promise<AccountHome>;
  lock: (userId: string, home: HomeAssociationCode) => Promise<void>;
};

/** One lock at a time per student, so parallel first votes cannot each win. */
const pending = new Map<string, Promise<unknown>>();

/** Lock the association on first use. Returns the one that is actually locked. */
export function ensureHomeLocked(
  userId: string,
  home: HomeAssociationCode,
  store: HomeStore,
): Promise<HomeAssociationCode> {
  const task = async () => {
    const { locked } = await store.read(userId);
    if (locked) return locked;
    await store.lock(userId, home);
    return home;
  };
  const previous = pending.get(userId) ?? Promise.resolve();
  const next = previous.then(task, task);
  pending.set(userId, next);
  const done = () => {
    if (pending.get(userId) === next) pending.delete(userId);
  };
  next.then(done, done);
  return next;
}
