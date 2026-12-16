import { useCallback, useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { useFocusEffect } from "expo-router";

import { AppText } from "@/components/AppText";
import { IosToggle } from "@/components/IosToggle";
import { useThemeColors } from "@/hooks/useThemeColors";
import {
  disableWebPushAlerts,
  enableWebPushAlerts,
  getWebPushStatus,
  isWebPushSupported,
  onWebPushStatusChange,
  type WebPushStatus,
} from "@/lib/webPush";

function isIosSafariBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isStandaloneDisplay(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  return window.matchMedia("(display-mode: standalone)").matches;
}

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
    if (!isWebPushSupported()) {
      setStatus("unsupported");
      return;
    }
    setStatus(await getWebPushStatus());
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    void refresh();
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

  const iosNeedsHomeScreen = isIosSafariBrowser() && !isStandaloneDisplay();

  if (status === "unsupported") {
    return (
      <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
        {iosNeedsHomeScreen
          ? "On iPhone, Share → Add to Home Screen, then open Election Watch from the icon to enable alerts."
          : "Push alerts need Chrome/Edge on the live PWA. Expo’s web simulator blocks service workers."}
      </AppText>
    );
  }

  const subscribed = status === "subscribed";
  const denied = status === "denied";
  const locked = denied || iosNeedsHomeScreen;

  const onToggle = async (next: boolean) => {
    if (busy || locked) return;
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
      const latest = await getWebPushStatus();
      setStatus(latest);
      if (latest === "subscribed") {
        setHint(null);
      } else {
        setHint(result.reason);
      }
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
              color: locked ? colors.mutedForeground : colors.foreground,
            }}
          >
            {denied
              ? "Blocked in browser settings"
              : iosNeedsHomeScreen
                ? "Install to Home Screen for alerts"
                : "Official IEC updates for this browser"}
          </AppText>
        </View>
        <IosToggle
          value={subscribed}
          onValueChange={(value) => {
            if (!busy && !locked) void onToggle(value);
          }}
          inactiveColor={isDark ? colors.muted : undefined}
        />
      </View>
      {iosNeedsHomeScreen && !hint ? (
        <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
          Share → Add to Home Screen, open the app icon, then turn this on.
        </AppText>
      ) : null}
      {hint ? (
        <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
