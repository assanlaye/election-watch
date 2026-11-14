import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Download, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { IosAddToHomeSheet } from "@/components/IosAddToHomeSheet";
import { STORAGE_KEYS } from "@/constants/storageKeys";
import { BrandColors } from "@/constants/themeColors";
import {
  captureBeforeInstallPrompt,
  hasDeferredInstallPrompt,
  isIosDevice,
  isPwaStandalone,
  promptPwaInstall,
  subscribePwaInstall,
} from "@/lib/pwaInstall";

const DISMISS_DAYS = 7;
const SHOW_DELAY_MS = 1200;

type PromptKind = "android" | "ios" | null;

/**
 * Web install prompt:
 * - Android/Chrome: compact Install button (native beforeinstallprompt)
 * - iOS Safari: short Add to Home Screen steps (no native install API)
 */
export function PwaInstallPrompt() {
  const insets = useSafeAreaInsets();
  const visibleRef = useRef(false);
  const [kind, setKind] = useState<PromptKind>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [canInstall, setCanInstall] = useState(false);

  useEffect(() => {
    visibleRef.current = visible;
  }, [visible]);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    if (isPwaStandalone()) return;

    let cancelled = false;
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    const ios = isIosDevice();

    const recentlyDismissed = async () => {
      try {
        const raw = await AsyncStorage.getItem(
          STORAGE_KEYS.pwaInstallDismissed,
        );
        if (!raw) return false;
        const at = Number(raw);
        return (
          Number.isFinite(at) &&
          Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000
        );
      } catch {
        return false;
      }
    };

    const onBeforeInstall = (event: Event) => {
      captureBeforeInstallPrompt(event);
      void (async () => {
        if (cancelled || isPwaStandalone()) return;
        if (visibleRef.current) return;
        if (await recentlyDismissed()) return;
        setKind("android");
        setVisible(true);
      })();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    const unsub = subscribePwaInstall(() => {
      setCanInstall(hasDeferredInstallPrompt());
    });
    setCanInstall(hasDeferredInstallPrompt());

    if (ios) {
      showTimer = setTimeout(() => {
        void (async () => {
          if (cancelled || isPwaStandalone()) return;
          if (await recentlyDismissed()) return;
          setKind("ios");
          setVisible(true);
        })();
      }, SHOW_DELAY_MS);
    }

    return () => {
      cancelled = true;
      if (showTimer) clearTimeout(showTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      unsub();
    };
  }, []);

  if (Platform.OS !== "web" || !visible || !kind) return null;

  const dismiss = () => {
    setVisible(false);
    void AsyncStorage.setItem(
      STORAGE_KEYS.pwaInstallDismissed,
      String(Date.now()),
    );
  };

  const install = async () => {
    if (!canInstall && !hasDeferredInstallPrompt()) return;
    setBusy(true);
    try {
      const outcome = await promptPwaInstall();
      if (outcome === "accepted") dismiss();
    } finally {
      setBusy(false);
      setCanInstall(hasDeferredInstallPrompt());
    }
  };

  if (kind === "android") {
    return (
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: Math.max(insets.bottom, 12) + 8,
          zIndex: 1000,
          elevation: 12,
        }}
      >
        <View
          style={{
            alignSelf: "center",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            borderRadius: 999,
            backgroundColor: BrandColors.electionNavy,
            paddingLeft: 6,
            paddingRight: 4,
            paddingVertical: 4,
            shadowColor: "#000",
            shadowOpacity: 0.22,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
          }}
        >
          <Pressable
            onPress={() => void install()}
            disabled={busy}
            accessibilityLabel="Install app"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              paddingVertical: 10,
              paddingHorizontal: 14,
              opacity: busy ? 0.75 : 1,
            }}
          >
            <Download size={18} color="#ffffff" />
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 15,
                color: "#ffffff",
              }}
            >
              {busy ? "Installing…" : "Install"}
            </AppText>
          </Pressable>
          <Pressable
            onPress={dismiss}
            hitSlop={8}
            accessibilityLabel="Dismiss"
            style={{
              height: 36,
              width: 36,
              borderRadius: 18,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: "rgba(255,255,255,0.14)",
            }}
          >
            <X size={16} color="#ffffff" />
          </Pressable>
        </View>
      </View>
    );
  }

  return <IosAddToHomeSheet visible={visible} onClose={dismiss} />;
}
