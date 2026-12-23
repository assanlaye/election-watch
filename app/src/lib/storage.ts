import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/constants/storageKeys";
import type { ThemeMode } from "@/constants/themeColors";
import type { UserAppData } from "@/data/types";
import {
  filterCampsForUnion,
  filterCandidatesForUnion,
} from "@/lib/electionIsolation";

export type CachedAppDataEntry = {
  data: UserAppData;
  cachedAt: string;
};

type AppDataCacheMap = Record<string, CachedAppDataEntry>;

/** Clerk user currently bound to ballot storage. Unbound reads return empty. */
let ballotStorageAccountId: string | null = null;

function appDataCacheKey(union: string, year: string) {
  return `${union.trim().toUpperCase()}:${year}`;
}

function scopedBallotKey(base: string): string | null {
  if (!ballotStorageAccountId) return null;
  return `${base}:${ballotStorageAccountId}`;
}

/**
 * Bind ballot selections/drafts to the signed-in Clerk account so another
 * account on the same device cannot restore the previous voter's review.
 */
export function bindBallotStorageAccount(userId: string | null | undefined) {
  const next = userId?.trim() || null;
  ballotStorageAccountId = next;
}

async function migrateLegacyBallotKey(base: string): Promise<void> {
  const scoped = scopedBallotKey(base);
  if (!scoped) return;
  const [current, legacy] = await Promise.all([
    AsyncStorage.getItem(scoped),
    AsyncStorage.getItem(base),
  ]);
  if (!current && legacy) {
    await AsyncStorage.setItem(scoped, legacy);
  }
  if (legacy) {
    await AsyncStorage.removeItem(base);
  }
}

export async function getOnboardingDone(): Promise<boolean> {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.onboardingDone);
  return value === "true";
}

export async function setOnboardingDone(): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.onboardingDone, "true");
}

export async function getStoredTheme(): Promise<ThemeMode | null> {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.theme);
  if (value === "light" || value === "dark") return value;
  return null;
}

export async function setStoredTheme(theme: ThemeMode): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.theme, theme);
}

export async function getBallotCast(): Promise<boolean> {
  await migrateLegacyBallotKey(STORAGE_KEYS.ballotCast);
  const key = scopedBallotKey(STORAGE_KEYS.ballotCast);
  if (!key) return false;
  const value = await AsyncStorage.getItem(key);
  return value === "true";
}

export async function setBallotCast(station?: string): Promise<void> {
  const castKey = scopedBallotKey(STORAGE_KEYS.ballotCast);
  if (!castKey) return;
  await AsyncStorage.setItem(castKey, "true");
  if (station) {
    const stationKey = scopedBallotKey(STORAGE_KEYS.ballotStation);
    if (stationKey) await AsyncStorage.setItem(stationKey, station);
  }
}

export async function getBallotStation(): Promise<string | null> {
  await migrateLegacyBallotKey(STORAGE_KEYS.ballotStation);
  const key = scopedBallotKey(STORAGE_KEYS.ballotStation);
  if (!key) return null;
  return AsyncStorage.getItem(key);
}

export async function getBallotSelections(): Promise<Record<string, string>> {
  try {
    await migrateLegacyBallotKey(STORAGE_KEYS.ballotSelections);
    const key = scopedBallotKey(STORAGE_KEYS.ballotSelections);
    if (!key) return {};
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== "object") return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === "string" && v.trim()) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export async function setBallotSelections(
  selections: Record<string, string>,
): Promise<void> {
  const key = scopedBallotKey(STORAGE_KEYS.ballotSelections);
  if (!key) return;
  await AsyncStorage.setItem(key, JSON.stringify(selections));
}

export type BallotDraft = {
  selections: Record<string, string>;
  positionIndex: number;
};

// Finish a pending selection write before moving positions or clearing a draft.
let draftWrite = Promise.resolve();

function queueBallotDraftWrite(write: () => Promise<void>) {
  const pending = draftWrite.then(write);
  draftWrite = pending.catch(() => {});
  return pending;
}

/** Mid-vote draft — survives remount / election re-resolve races. */
export async function getBallotDraft(): Promise<BallotDraft | null> {
  try {
    await migrateLegacyBallotKey(STORAGE_KEYS.ballotDraft);
    const key = scopedBallotKey(STORAGE_KEYS.ballotDraft);
    if (!key) return null;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BallotDraft>;
    if (!parsed || typeof parsed !== "object") return null;
    const selections: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed.selections ?? {})) {
      if (typeof v === "string" && v.trim()) selections[k] = v;
    }
    const positionIndex = Math.max(
      0,
      Math.floor(Number(parsed.positionIndex) || 0),
    );
    if (!Object.keys(selections).length && positionIndex === 0) return null;
    return { selections, positionIndex };
  } catch {
    return null;
  }
}

export async function setBallotDraft(draft: BallotDraft): Promise<void> {
  const key = scopedBallotKey(STORAGE_KEYS.ballotDraft);
  if (!key) throw new Error("Ballot draft storage is unavailable.");
  await queueBallotDraftWrite(() => AsyncStorage.setItem(key, JSON.stringify(draft)));
}

export async function clearBallotDraft(): Promise<void> {
  const key = scopedBallotKey(STORAGE_KEYS.ballotDraft);
  await queueBallotDraftWrite(async () => {
    if (key) await AsyncStorage.removeItem(key);
    await AsyncStorage.removeItem(STORAGE_KEYS.ballotDraft);
  });
}

/** ownerId is null while the choice was made before signing in. */
export type HomeUnitRecord = { code: string; ownerId: string | null };

export async function getHomeUnitRecord(): Promise<HomeUnitRecord | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.homeUnit);
    const parsed = raw ? (JSON.parse(raw) as Partial<HomeUnitRecord>) : null;
    if (typeof parsed?.code !== "string" || !parsed.code) return null;
    return {
      code: parsed.code,
      ownerId: typeof parsed.ownerId === "string" ? parsed.ownerId : null,
    };
  } catch {
    return null;
  }
}

export async function getHomeUnit(): Promise<string | null> {
  return (await getHomeUnitRecord())?.code ?? null;
}

export async function setHomeUnit(
  code: string,
  ownerId: string | null,
): Promise<void> {
  const previous = await getHomeUnitRecord();
  const sameStudent =
    previous && (previous.ownerId === null || previous.ownerId === ownerId);
  // The ITCA program is part of the same choice, so it must not outlive it.
  if (!sameStudent) await AsyncStorage.removeItem(STORAGE_KEYS.itcaProgram);
  await AsyncStorage.setItem(
    STORAGE_KEYS.homeUnit,
    JSON.stringify({ code, ownerId } satisfies HomeUnitRecord),
  );
}

/** Forget this device's association on sign-out. The account keeps its own. */
export async function clearHomeUnit(): Promise<void> {
  await AsyncStorage.multiRemove([
    STORAGE_KEYS.homeUnit,
    STORAGE_KEYS.itcaProgram,
  ]);
}

export async function getItcaProgram(): Promise<string | null> {
  return AsyncStorage.getItem(STORAGE_KEYS.itcaProgram);
}

export async function setItcaProgram(code: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.itcaProgram, code);
}

function ballotAccountKeys(): string[] {
  const bases: string[] = [
    STORAGE_KEYS.ballotCast,
    STORAGE_KEYS.ballotStation,
    STORAGE_KEYS.ballotSelections,
    STORAGE_KEYS.ballotDraft,
  ];
  const keys = [...bases];
  if (ballotStorageAccountId) {
    for (const base of bases) keys.push(`${base}:${ballotStorageAccountId}`);
  }
  return keys;
}

/** Clears local cast lock + saved selections (keeps home association). */
export async function clearCastFlags(): Promise<void> {
  await AsyncStorage.multiRemove(ballotAccountKeys());
}

/** Clears local ballot lock so the same account can vote again (testing). */
export async function clearBallotCast(): Promise<void> {
  // Never clear homeUnit — association is permanent for the student.
  await AsyncStorage.multiRemove(ballotAccountKeys());
}

export async function getCachedAppData(
  union: string,
  year: string,
): Promise<CachedAppDataEntry | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.appDataCache);
    if (!raw) return null;
    const map = JSON.parse(raw) as AppDataCacheMap;
    const entry = map[appDataCacheKey(union, year)];
    if (!entry?.data || typeof entry.cachedAt !== "string") return null;
    // Reject poisoned entries (e.g. UTGSU slate stored under ECOMANSA:2026).
    const storedType = String(entry.data.electionType || "")
      .trim()
      .toUpperCase();
    const want = union.trim().toUpperCase();
    if (!storedType || storedType !== want) return null;
    const storedYear = String(entry.data.electionYear || "").trim();
    if (storedYear && storedYear !== year) return null;
    // Drop cross-family parties that may have been cached before isolation.
    return {
      ...entry,
      data: {
        ...entry.data,
        partyCamps: filterCampsForUnion(want, entry.data.partyCamps ?? []),
        candidates: filterCandidatesForUnion(
          want,
          entry.data.candidates ?? [],
        ),
      },
    };
  } catch {
    return null;
  }
}

export async function setCachedAppData(
  union: string,
  year: string,
  data: UserAppData,
): Promise<void> {
  try {
    const storedType = String(data.electionType || "").trim().toUpperCase();
    const want = union.trim().toUpperCase();
    // Never persist a cross-union payload under this union's cache key.
    if (!storedType || storedType !== want) return;
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.appDataCache);
    const map: AppDataCacheMap = raw
      ? ((JSON.parse(raw) as AppDataCacheMap) ?? {})
      : {};
    map[appDataCacheKey(union, year)] = {
      data,
      cachedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(STORAGE_KEYS.appDataCache, JSON.stringify(map));
  } catch {
    // Offline viewing is best-effort; never break the live path.
  }
}

export type LastHomeElection = {
  union: string;
  year: string;
};

export async function getLastHomeElection(): Promise<LastHomeElection | null> {
  return readHomeElection(STORAGE_KEYS.lastHomeElection);
}

/** Election Home opened on last time, used to paint before the network replies. */
export async function getDefaultHomeElection(): Promise<LastHomeElection | null> {
  return readHomeElection(STORAGE_KEYS.defaultHomeElection);
}

async function readHomeElection(key: string): Promise<LastHomeElection | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastHomeElection>;
    const union = typeof parsed.union === "string" ? parsed.union.trim() : "";
    const year = typeof parsed.year === "string" ? parsed.year.trim() : "";
    if (!union || !year) return null;
    return { union, year };
  } catch {
    return null;
  }
}

export async function setLastHomeElection(
  union: string,
  year: string,
): Promise<void> {
  await writeHomeElection(STORAGE_KEYS.lastHomeElection, union, year);
}

export async function setDefaultHomeElection(
  union: string,
  year: string,
): Promise<void> {
  await writeHomeElection(STORAGE_KEYS.defaultHomeElection, union, year);
}

async function writeHomeElection(
  key: string,
  union: string,
  year: string,
): Promise<void> {
  const u = union.trim();
  const y = year.trim();
  if (!u || !y) return;
  try {
    await AsyncStorage.setItem(
      key,
      JSON.stringify({ union: u, year: y }),
    );
  } catch {
    // Best-effort preference only.
  }
}
