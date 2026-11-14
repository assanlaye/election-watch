import { useEffect, useRef, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Download, Share, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { STORAGE_KEYS } from "@/constants/storageKeys";
import { BrandColors } from "@/constants/themeColors";

const DISMISS_DAYS = 7;
const SHOW_DELAY_MS = 1200;

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type PromptKind = "android" | "ios" | null;

function isStandaloneDisplay() {
  if (typeof window === "undefined") return false;
  const mq = window.matchMedia?.("(display-mode: standalone)")?.matches;
  const iosStandalone =
    "standalone" in navigator &&
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || iosStandalone);
}

function detectIos() {
  if (typeof navigator === "undefined") return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent || "");
}

/**
 * Web install prompt:
 * - Android/Chrome: compact Install button (native beforeinstallprompt)
 * - iOS Safari: short Add to Home Screen steps (no native install API)
 */
export function PwaInstallPrompt() {
  const insets = useSafeAreaInsets();
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const [kind, setKind] = useState<PromptKind>(null);
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    if (isStandaloneDisplay()) return;

    let cancelled = false;
    let showTimer: ReturnType<typeof setTimeout> | null = null;
    const ios = detectIos();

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
      event.preventDefault();
      deferred.current = event as BeforeInstallPromptEvent;
      void (async () => {
        if (cancelled || isStandaloneDisplay()) return;
        if (await recentlyDismissed()) return;
        setKind("android");
        setVisible(true);
      })();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    // iOS has no beforeinstallprompt — show Add to Home Screen guidance.
    if (ios) {
      showTimer = setTimeout(() => {
        void (async () => {
          if (cancelled || isStandaloneDisplay()) return;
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
    const event = deferred.current;
    if (!event) return;
    setBusy(true);
    try {
      await event.prompt();
      await event.userChoice;
      dismiss();
    } catch {
      // User dismissed the browser sheet — leave our button up.
    } finally {
      deferred.current = null;
      setBusy(false);
    }
  };

  // Android: install control only — no instructional sheet.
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

  // iOS: Safari has no install API — spell out Add to Home Screen.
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
          backgroundColor: "rgba(15, 23, 41, 0.4)",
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
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 16) + 6,
            gap: 12,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 36,
              height: 4,
              borderRadius: 999,
              backgroundColor: "#D9DEE8",
            }}
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 17,
                color: BrandColors.electionNavy,
              }}
            >
              Add to Home Screen
            </AppText>
            <Pressable
              onPress={dismiss}
              hitSlop={10}
              accessibilityLabel="Close"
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

          <AppText
            style={{
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 14,
              lineHeight: 20,
              color: "#5B6475",
            }}
          >
            On iPhone, open this site in Safari, then:
          </AppText>

          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  height: 28,
                  width: 28,
                  borderRadius: 8,
                  backgroundColor: "#EEF1F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Share size={15} color={BrandColors.electionNavy} />
              </View>
              <AppText
                style={{
                  flex: 1,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  color: "#0f1729",
                }}
              >
                Tap Share
              </AppText>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  height: 28,
                  width: 28,
                  borderRadius: 8,
                  backgroundColor: "#EEF1F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 12,
                    color: BrandColors.electionNavy,
                  }}
                >
                  2
                </AppText>
              </View>
              <AppText
                style={{
                  flex: 1,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  color: "#0f1729",
                }}
              >
                Choose Add to Home Screen
              </AppText>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  height: 28,
                  width: 28,
                  borderRadius: 8,
                  backgroundColor: "#EEF1F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 12,
                    color: BrandColors.electionNavy,
                  }}
                >
                  3
                </AppText>
              </View>
              <AppText
                style={{
                  flex: 1,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  color: "#0f1729",
                }}
              >
                Tap Add
              </AppText>
            </View>
          </View>

          <Pressable
            onPress={dismiss}
            style={{
              marginTop: 4,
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
        </View>
      </View>
    </Modal>
  );
}
