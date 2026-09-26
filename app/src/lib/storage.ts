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
