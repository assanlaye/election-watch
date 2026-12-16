import { Pressable, View } from "react-native";

import { AppText } from "@/components/AppText";
import { useIsOnline } from "@/hooks/useIsOnline";
import { useThemeColors } from "@/hooks/useThemeColors";

type Props = {
  /** When true and offline, explain that shown tallies may be stale. */
  showingCachedResults?: boolean;
  /** API load failure while online (e.g. CORS) — do not look like empty finals. */
  loadError?: string | null;
  onRetry?: () => void;
};

export function OfflineBanner({
  showingCachedResults = false,
  loadError = null,
  onRetry,
}: Props) {
  const online = useIsOnline();
  const { colors, isDark } = useThemeColors();

  const showLoadError = online && Boolean(loadError?.trim());
  if (online && !showLoadError) return null;

  const title = !online
    ? "You're offline"
    : "Results could not load";
  const body = !online
    ? showingCachedResults
      ? "Showing last saved results. Voting requires a connection."
      : "Results need a connection the first time. Voting is unavailable offline."
    : showingCachedResults
      ? "Showing last saved results. Pull to refresh or tap retry."
      : "Check your connection, then retry. Vote totals are still on the server.";

  return (
    <View
      style={{
        marginHorizontal: 16,
        marginBottom: 8,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: isDark
          ? colors.elevated
          : showLoadError
            ? "#FEF2F2"
            : "#EEF2FF",
        borderWidth: 1,
        borderColor: isDark
          ? colors.border
          : showLoadError
            ? "#FECACA"
            : "#C7D2FE",
      }}
    >
      <AppText
        style={{
          fontFamily: "Manrope_600SemiBold",
          fontSize: 13,
          color: colors.foreground,
        }}
      >
        {title}
      </AppText>
      <AppText
        style={{
          marginTop: 2,
          fontFamily: "Manrope_400Regular",
          fontSize: 12,
          lineHeight: 17,
          color: colors.mutedForeground,
        }}
      >
        {body}
      </AppText>
      {showLoadError && onRetry ? (
        <Pressable
          onPress={onRetry}
          hitSlop={8}
          style={{ marginTop: 8, alignSelf: "flex-start" }}
        >
          <AppText
            style={{
              fontFamily: "Manrope_600SemiBold",
              fontSize: 13,
              color: colors.primary,
            }}
          >
            Retry
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
