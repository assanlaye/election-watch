import { useCallback, useMemo, useState } from "react";
import { RefreshControl } from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Local pull-to-refresh spinner — independent of publicStore.isLoading
 * so bootstrap / year-union changes don't keep the PTR indicator stuck.
 */
export function usePullToRefresh(refresh: () => Promise<unknown>) {
  const { colors, isDark } = useThemeColors();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh, refreshing]);

  const refreshControl = useMemo(
    () => (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={() => {
          void onRefresh();
        }}
        tintColor={colors.primary}
        colors={[colors.primary]}
        progressBackgroundColor={isDark ? colors.card : "#ffffff"}
      />
    ),
    [colors.card, colors.primary, isDark, onRefresh, refreshing],
  );

  return { refreshing, onRefresh, refreshControl };
}
