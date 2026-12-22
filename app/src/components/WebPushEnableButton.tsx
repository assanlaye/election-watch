import { useCallback, useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { useFocusEffect } from "expo-router";

import { AppText } from "@/components/AppText";
import { IosToggle } from "@/components/IosToggle";
import { useThemeColors } from "@/hooks/useThemeColors";
import {
  disableWebPushAlerts,
  enableWebPushAlerts,
  getWebPushUnavailableReason,
  getWebPushStatus,
  onWebPushStatusChange,
  prepareWebPushAlerts,
  type WebPushStatus,
} from "@/lib/webPush";

/**
 * Web-only announcement alerts toggle (browser / PWA).
 * Permission is requested only when turning on.
 */
export function WebPushEnableButton() {
  const { colors, isDark } = useThemeColors();
  const [status, setStatus] = useState<WebPushStatus | "loading">("loading");
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const latest = await getWebPushStatus();
    if (latest === "default" || latest === "unsubscribed") {
      prepareWebPushAlerts();
    }
    setStatus(latest);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    return onWebPushStatusChange(() => {
      setHint(null);
      void refresh();
    });
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== "web") return;
      void refresh();
    }, [refresh]),
  );

  if (Platform.OS !== "web") return null;
  if (status === "loading") return null;

  if (status === "unsupported") {
    return (
      <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
        {getWebPushUnavailableReason()}
      </AppText>
    );
  }

  const subscribed = status === "subscribed";
  const denied = status === "denied";

  const onToggle = async (next: boolean) => {
    if (busy || denied) return;
    if (next === subscribed) return;

    setBusy(true);
    setHint(null);

    if (!next) {
      const result = await disableWebPushAlerts();
      setBusy(false);
      if (result.ok) {
        setStatus("unsubscribed");
      } else {
        setHint(result.reason);
        await refresh();
      }
      return;
    }

    const result = await enableWebPushAlerts();
    setBusy(false);
    if (result.ok) {
      setStatus("subscribed");
      setHint(null);
    } else {
      await refresh();
      setHint(result.reason);
    }
  };

  return (
    <View style={{ gap: 6, opacity: busy ? 0.7 : 1 }}>
      <View className="flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1">
          <AppText
            className="text-base"
            style={{
              fontFamily: "Manrope_500Medium",
              color: denied ? colors.mutedForeground : colors.foreground,
            }}
          >
            {denied
              ? "Blocked in notification settings"
              : "Official IEC updates for this browser"}
          </AppText>
        </View>
        <IosToggle
          value={subscribed}
          onValueChange={(value) => {
            if (!busy && !denied) void onToggle(value);
          }}
          inactiveColor={isDark ? colors.muted : undefined}
        />
      </View>
      {hint ? (
        <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
