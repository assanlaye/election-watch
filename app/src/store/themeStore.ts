import { create } from "zustand";

import type { ThemeMode } from "@/constants/themeColors";
import { getStoredTheme, setStoredTheme } from "@/lib/storage";

type ThemeStore = {
  mode: ThemeMode;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggle: () => Promise<void>;
};

export const useThemeStore = create<ThemeStore>((set, get) => ({
  mode: "light",
  hydrated: false,
  hydrate: async () => {
    try {
      const stored = await getStoredTheme();
      set({ mode: stored ?? "light", hydrated: true });
    } catch {
      // Never block boot on storage failures (blank screen on return visits).
      set({ mode: "light", hydrated: true });
    }
  },
  setMode: async (mode) => {
    set({ mode });
    await setStoredTheme(mode);
  },
  toggle: async () => {
    const next = get().mode === "dark" ? "light" : "dark";
    set({ mode: next });
    await setStoredTheme(next);
  },
}));
