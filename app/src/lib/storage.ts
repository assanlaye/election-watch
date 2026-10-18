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

function ballotCastKey(userId: string) {
  return `${STORAGE_KEYS.ballotCast}:${userId}`;
}

function ballotStationKey(userId: string) {
  return `${STORAGE_KEYS.ballotStation}:${userId}`;
}

export async function getBallotCast(userId: string): Promise<boolean> {
  const value = await AsyncStorage.getItem(ballotCastKey(userId));
  return value === "true";
}

export async function setBallotCast(
  userId: string,
  station?: string,
): Promise<void> {
  await AsyncStorage.setItem(ballotCastKey(userId), "true");
  if (station) {
    await AsyncStorage.setItem(ballotStationKey(userId), station);
  }
}

export async function getBallotStation(userId: string): Promise<string | null> {
  return AsyncStorage.getItem(ballotStationKey(userId));
}

/** Clears local ballot lock so the same account can vote again (testing). */
export async function clearBallotCast(userId: string): Promise<void> {
  await AsyncStorage.multiRemove([
    ballotCastKey(userId),
    ballotStationKey(userId),
  ]);
}
