import { useEffect, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  Pressable,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Download, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { images } from "@/constants/images";
import { STORAGE_KEYS } from "@/constants/storageKeys";
import { BrandColors } from "@/constants/themeColors";

const DISMISS_DAYS = 7;
const SHOW_DELAY_MS = 1200;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PromptMode = "native" | "ios" | "android" | "desktop";

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const iosStandalone =
    "standalone" in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || iosStandalone);
}

function detectMode(): PromptMode {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const android = /Android/i.test(ua);
  if (iOS) return "ios";
  if (android) return "android";
  return "desktop";
}

function instructionsFor(mode: PromptMode): string {
  if (mode === "ios") {
    return "1. Tap Share in Safari\n2. Choose “Add to Home Screen”\n3. Tap Add";
  }
  if (mode === "android") {
    return "1. Tap the browser menu (⋮)\n2. Choose “Install app” or “Add to Home screen”\n3. Confirm Install";
  }
  return "1. Open the browser menu\n2. Choose “Install Election Watch” / “Install app”\n3. Confirm";
}

/**
 * Always shows a custom install sheet on web (unless already installed /
 * recently dismissed). Uses beforeinstallprompt when the browser provides it.
 */
export function PwaInstallPrompt() {
  const insets = useSafeAreaInsets();
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<PromptMode>("android");
  const [canNativeInstall, setCanNativeInstall] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    if (isStandaloneDisplay()) return;

    let cancelled = false;
    let showTimer: ReturnType<typeof setTimeout> | null = null;

    const tryShow = async () => {
      try {
        const raw = await AsyncStorage.getItem(
          STORAGE_KEYS.pwaInstallDismissed,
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
      } catch {
        // ignore
      }
      if (cancelled || isStandaloneDisplay()) return;
      setMode(detectMode());
      setVisible(true);
    };

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      deferred.current = event as BeforeInstallPromptEvent;
      setCanNativeInstall(true);
      setMode("native");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // Always surface our popup — don't wait on the browser event.
    showTimer = setTimeout(() => {
      void tryShow();
    }, SHOW_DELAY_MS);

    return () => {
      cancelled = true;
      if (showTimer) clearTimeout(showTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  if (Platform.OS !== "web") return null;

  const dismiss = () => {
    setVisible(false);
    void AsyncStorage.setItem(
      STORAGE_KEYS.pwaInstallDismissed,
      String(Date.now()),
    );
  };

  const install = async () => {
    const event = deferred.current;
    if (!event) return;
    setBusy(true);
    try {
      await event.prompt();
      await event.userChoice;
      dismiss();
    } catch {
      // keep sheet open with manual instructions
    } finally {
      deferred.current = null;
      setCanNativeInstall(false);
      setBusy(false);
    }
  };

  const showNativeButton = mode === "native" || canNativeInstall;
  const guideMode: PromptMode =
    mode === "native" ? detectMode() : mode;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={dismiss}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(15, 23, 41, 0.45)",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={dismiss}
          accessibilityLabel="Dismiss"
        />
        <View
          style={{
            backgroundColor: "#ffffff",
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingHorizontal: 22,
            paddingTop: 18,
            paddingBottom: Math.max(insets.bottom, 18) + 8,
            gap: 14,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 40,
              height: 4,
              borderRadius: 999,
              backgroundColor: "#D9DEE8",
              marginBottom: 4,
            }}
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 14,
            }}
          >
            <Image
              source={images.logo}
              style={{ width: 56, height: 56, borderRadius: 14 }}
              resizeMode="cover"
            />
            <View style={{ flex: 1, gap: 4 }}>
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_800ExtraBold",
                  fontSize: 18,
                  color: BrandColors.electionNavy,
                }}
              >
                Install Election Watch
              </AppText>
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_400Regular",
                  fontSize: 14,
                  lineHeight: 20,
                  color: "#5B6475",
                }}
              >
                Install this app on your phone for quick access to vote, live
                results, and announcements — works like a normal app.
              </AppText>
            </View>
            <Pressable
              onPress={dismiss}
              hitSlop={10}
              accessibilityLabel="Close install prompt"
              style={{
                height: 32,
                width: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#F4F6F9",
              }}
            >
              <X size={16} color="#5B6475" />
            </Pressable>
          </View>

          {!showNativeButton ? (
            <View
              style={{
                borderRadius: 16,
                backgroundColor: "#F4F6F9",
                padding: 14,
                gap: 8,
              }}
            >
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  fontSize: 13,
                  color: BrandColors.electionNavy,
                }}
              >
                How to install
              </AppText>
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_400Regular",
                  fontSize: 13,
                  lineHeight: 19,
                  color: "#5B6475",
                }}
              >
                {instructionsFor(guideMode)}
              </AppText>
            </View>
          ) : null}

          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Pressable
              onPress={dismiss}
              style={{
                flex: 1,
                borderRadius: 14,
                paddingVertical: 14,
                alignItems: "center",
                backgroundColor: "#EEF1F6",
              }}
            >
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  fontSize: 15,
                  color: "#3D4F6F",
                }}
              >
                Not now
              </AppText>
            </Pressable>

            {showNativeButton ? (
              <Pressable
                onPress={() => void install()}
                disabled={busy}
                style={{
                  flex: 1.2,
                  borderRadius: 14,
                  paddingVertical: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "row",
                  gap: 8,
                  backgroundColor: BrandColors.electionNavy,
                  opacity: busy ? 0.7 : 1,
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
                  {busy ? "Opening…" : "Install app"}
                </AppText>
              </Pressable>
            ) : (
              <Pressable
                onPress={dismiss}
                style={{
                  flex: 1.2,
                  borderRadius: 14,
                  paddingVertical: 14,
                  alignItems: "center",
                  backgroundColor: BrandColors.electionNavy,
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 15,
                    color: "#ffffff",
                  }}
                >
                  Got it
                </AppText>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
