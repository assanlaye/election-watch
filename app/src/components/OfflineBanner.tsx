import { View } from "react-native";

import { AppText } from "@/components/AppText";
import { useIsOnline } from "@/hooks/useIsOnline";
import { useThemeColors } from "@/hooks/useThemeColors";

type Props = {
  /** When true and offline, explain that shown tallies may be stale. */
  showingCachedResults?: boolean;
};

export function OfflineBanner({ showingCachedResults = false }: Props) {
  const online = useIsOnline();
  const { colors, isDark } = useThemeColors();

  if (online) return null;

  return (
    <View
      style={{
        marginHorizontal: 16,
        marginBottom: 8,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: isDark ? colors.elevated : "#EEF2FF",
        borderWidth: 1,
        borderColor: isDark ? colors.border : "#C7D2FE",
      }}
    >
      <AppText
        style={{
          fontFamily: "PlusJakartaSans_600SemiBold",
          fontSize: 13,
          color: colors.foreground,
        }}
      >
        You're offline
      </AppText>
      <AppText
        style={{
          marginTop: 2,
          fontFamily: "PlusJakartaSans_400Regular",
          fontSize: 12,
          lineHeight: 17,
          color: colors.mutedForeground,
        }}
      >
        {showingCachedResults
          ? "Showing last saved results. Voting requires a connection."
          : "Results need a connection the first time. Voting is unavailable offline."}
      </AppText>
    </View>
  );
}
