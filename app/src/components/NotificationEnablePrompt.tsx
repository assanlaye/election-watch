import { useEffect, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Bell, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { STORAGE_KEYS } from "@/constants/storageKeys";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { onRequestNotificationPrompt } from "@/lib/notificationPromptBus";
import { registerForPushNotifications } from "@/lib/push";
import {
  dropHeldVoteNotification,
  sendHeldVoteNotification,
} from "@/lib/voteNotification";
import {
  enableWebPushAlerts,
  getWebPushStatus,
  isWebPushSupported,
  prepareWebPushAlerts,
} from "@/lib/webPush";

const DISMISS_DAYS = 7;
const SHOW_DELAY_MS = 1600;

async function needsPrompt(): Promise<boolean> {
  if (Platform.OS === "web") {
    if (!isWebPushSupported()) return false;
    const status = await getWebPushStatus();
    return status !== "subscribed" && status !== "denied";
  }

  if (!Device.isDevice) return false;
  const { status } = await Notifications.getPermissionsAsync();
  return status !== "granted" && status !== "denied";
}

async function enableNotifications(): Promise<
  { ok: true } | { ok: false; reason: string }
> {
  if (Platform.OS === "web") {
    return enableWebPushAlerts();
  }
  const token = await registerForPushNotifications();
  if (token) return { ok: true };
  return {
    ok: false,
    reason:
      "Couldn’t enable notifications. Check system settings and try again.",
  };
}

/**
 * Soft ask to enable notifications when they are not on yet.
 * Covers browser/PWA (Web Push) and native (Expo).
 */
export function NotificationEnablePrompt() {
  const { colors } = useThemeColors();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorHint, setErrorHint] = useState<string | null>(null);
  const [afterVote, setAfterVote] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" && Platform.OS === "web") return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const showIfNeeded = async (opts?: { force?: boolean }) => {
      try {
        if (!(await needsPrompt())) return;
        if (!opts?.force) {
          const raw = await AsyncStorage.getItem(
            STORAGE_KEYS.notificationPromptDismissed,
          );
          if (raw) {
            const at = Number(raw);
            if (
              Number.isFinite(at) &&
              Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000
            ) {
              return;
            }
          }
        }
        if (!cancelled) {
          if (Platform.OS === "web") prepareWebPushAlerts();
          if (opts?.force) setAfterVote(true);
          setVisible(true);
        }
      } catch {
        /* ignore */
      }
    };

    void (async () => {
      timer = setTimeout(() => {
        void showIfNeeded();
      }, SHOW_DELAY_MS);
    })();

    const unsubscribe = onRequestNotificationPrompt(() => {
      void showIfNeeded({ force: true });
    });

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  if (!visible) return null;

  const dismiss = async () => {
    setVisible(false);
    setAfterVote(false);
    dropHeldVoteNotification();
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.notificationPromptDismissed,
        String(Date.now()),
      );
    } catch {
      /* ignore */
    }
  };

  const enable = async () => {
    if (busy) return;
    setBusy(true);
    setErrorHint(null);
    const result = await enableNotifications();
    setBusy(false);
    // Permission alone is enough here, even if push registration failed.
    void sendHeldVoteNotification().catch(() => undefined);
    if (result.ok) {
      setVisible(false);
      setAfterVote(false);
      setErrorHint(null);
      try {
        await AsyncStorage.removeItem(STORAGE_KEYS.notificationPromptDismissed);
      } catch {
        /* ignore */
      }
      return;
    }
    // Keep the prompt open with a real reason — silent dismiss looked broken.
    setErrorHint(result.reason);
  };

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 z-40 px-3"
      style={{ bottom: Math.max(insets.bottom, 12) + 72 }}
    >
      <View
        className="flex-row items-center gap-3 rounded-2xl border px-3 py-3"
        style={{
          backgroundColor: colors.card,
          borderColor: colors.border,
          shadowColor: "#000",
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        <Bell size={18} color={BrandColors.electionNavy} />
        <View className="min-w-0 flex-1">
          <AppText
            className="text-sm"
            style={{
              fontFamily: "Manrope_600SemiBold",
              color: colors.foreground,
            }}
          >
            Turn on notifications?
          </AppText>
          <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
            {errorHint ||
              (afterVote
                ? "Get confirmation that your vote was recorded"
                : "Get official election alerts")}
          </AppText>
        </View>
        <Pressable
          onPress={() => void enable()}
          disabled={busy}
          className="rounded-lg px-3 py-2"
          style={{
            backgroundColor: BrandColors.electionNavy,
            opacity: busy ? 0.7 : 1,
          }}
        >
          <AppText
            className="text-xs"
            style={{
              fontFamily: "Manrope_600SemiBold",
              color: "#ffffff",
            }}
          >
            Enable
          </AppText>
        </Pressable>
        <Pressable
          onPress={() => void dismiss()}
          hitSlop={8}
          accessibilityLabel="Dismiss"
        >
          <X size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>
    </View>
  );
}
