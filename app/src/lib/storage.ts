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

function appDataCacheKey(union: string, year: string) {
  return `${union.trim().toUpperCase()}:${year}`;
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
  const value = await AsyncStorage.getItem(STORAGE_KEYS.ballotCast);
  return value === "true";
}

export async function setBallotCast(station?: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.ballotCast, "true");
  if (station) {
    await AsyncStorage.setItem(STORAGE_KEYS.ballotStation, station);
  }
}

export async function getBallotStation(): Promise<string | null> {
  return AsyncStorage.getItem(STORAGE_KEYS.ballotStation);
}

export async function getBallotSelections(): Promise<Record<string, string>> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ballotSelections);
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
  await AsyncStorage.setItem(
    STORAGE_KEYS.ballotSelections,
    JSON.stringify(selections),
  );
}

export type BallotDraft = {
  selections: Record<string, string>;
  positionIndex: number;
};

/** Mid-vote draft — survives remount / election re-resolve races. */
export async function getBallotDraft(): Promise<BallotDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ballotDraft);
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
  await AsyncStorage.setItem(STORAGE_KEYS.ballotDraft, JSON.stringify(draft));
}

export async function clearBallotDraft(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.ballotDraft);
}

export async function getHomeUnit(): Promise<string | null> {
  return AsyncStorage.getItem(STORAGE_KEYS.homeUnit);
}

export async function setHomeUnit(code: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.homeUnit, code);
}

export async function getItcaProgram(): Promise<string | null> {
  return AsyncStorage.getItem(STORAGE_KEYS.itcaProgram);
}

export async function setItcaProgram(code: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.itcaProgram, code);
}

/** Clears local cast lock + saved selections (keeps home association). */
export async function clearCastFlags(): Promise<void> {
  await AsyncStorage.multiRemove([
    STORAGE_KEYS.ballotCast,
    STORAGE_KEYS.ballotStation,
    STORAGE_KEYS.ballotSelections,
    STORAGE_KEYS.ballotDraft,
  ]);
}

/** Clears local ballot lock so the same account can vote again (testing). */
export async function clearBallotCast(): Promise<void> {
  // Never clear homeUnit — association is permanent for the student.
  await AsyncStorage.multiRemove([
    STORAGE_KEYS.ballotCast,
    STORAGE_KEYS.ballotStation,
    STORAGE_KEYS.ballotSelections,
    STORAGE_KEYS.ballotDraft,
  ]);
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
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.lastHomeElection);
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
  const u = union.trim();
  const y = year.trim();
  if (!u || !y) return;
  try {
    await AsyncStorage.setItem(
      STORAGE_KEYS.lastHomeElection,
      JSON.stringify({ union: u, year: y }),
    );
  } catch {
    // Best-effort preference only.
  }
}
