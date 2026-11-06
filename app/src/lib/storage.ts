import AsyncStorage from "@react-native-async-storage/async-storage";

import { STORAGE_KEYS } from "@/constants/storageKeys";
import type { ThemeMode } from "@/constants/themeColors";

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

export async function getHomeUnit(): Promise<string | null> {
  return AsyncStorage.getItem(STORAGE_KEYS.homeUnit);
}

export async function setHomeUnit(code: string): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.homeUnit, code);
}

/** Clears local ballot lock so the same account can vote again (testing). */
export async function clearBallotCast(): Promise<void> {
  await AsyncStorage.multiRemove([
    STORAGE_KEYS.ballotCast,
    STORAGE_KEYS.ballotStation,
    STORAGE_KEYS.homeUnit,
  ]);
}
