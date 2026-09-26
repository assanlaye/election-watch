import { themeColors } from "@/constants/themeColors";
import { useThemeStore } from "@/store/themeStore";

export function useThemeColors() {
  const mode = useThemeStore((state) => state.mode);
  return {
    mode,
    isDark: mode === "dark",
    colors: themeColors[mode],
  };
}
