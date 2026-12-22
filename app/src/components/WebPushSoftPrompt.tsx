import { useEffect, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Bell, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { STORAGE_KEYS } from "@/constants/storageKeys";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import {
  enableWebPushAlerts,
  getWebPushStatus,
  isWebPushSupported,
  prepareWebPushAlerts,
} from "@/lib/webPush";

const DISMISS_DAYS = 7;
const SHOW_DELAY_MS = 1800;

/**
 * Soft ask for Web Push — shown once users are in the app,
 * before the hard browser permission prompt.
 */
export function WebPushSoftPrompt() {
  const { colors } = useThemeColors();
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorHint, setErrorHint] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    if (!isWebPushSupported()) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    void (async () => {
      try {
        const status = await getWebPushStatus();
        if (cancelled || status === "subscribed" || status === "denied") return;

        const raw = await AsyncStorage.getItem(
          STORAGE_KEYS.webPushPromptDismissed,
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

        timer = setTimeout(() => {
          if (!cancelled) {
            prepareWebPushAlerts();
            setVisible(true);
          }
        }, SHOW_DELAY_MS);
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (Platform.OS !== "web" || !visible) return null;

  const dismiss = async () => {
    setVisible(false);
    try {
      await AsyncStorage.setItem(
        STORAGE_KEYS.webPushPromptDismissed,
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
    const result = await enableWebPushAlerts();
    setBusy(false);
    if (result.ok) {
      setVisible(false);
      try {
        await AsyncStorage.removeItem(STORAGE_KEYS.webPushPromptDismissed);
      } catch {
        /* ignore */
      }
    } else {
      setErrorHint(result.reason);
    }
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
            Get official alerts?
          </AppText>
          <AppText className="text-xs" style={{ color: colors.mutedForeground }}>
            {errorHint ?? "IEC announcements on this device"}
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
            {busy ? "…" : "Enable"}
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
