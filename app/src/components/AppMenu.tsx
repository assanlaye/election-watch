import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Switch,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HelpCircle, Info, Menu as MenuIcon } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useThemeStore } from "@/store/themeStore";

export function AppMenu() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useThemeColors();
  const setMode = useThemeStore((s) => s.setMode);
  const slide = useRef(new Animated.Value(-320)).current;

  useEffect(() => {
    Animated.timing(slide, {
      toValue: open ? 0 : -320,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [open, slide]);

  return (
    <>
      <Pressable
        accessibilityLabel="Open menu"
        onPress={() => setOpen(true)}
        className="h-10 w-10 items-center justify-center"
      >
        <MenuIcon size={20} color={colors.foreground} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.backdrop}>
          <Animated.View
            style={[
              styles.panel,
              {
                transform: [{ translateX: slide }],
                backgroundColor: colors.background,
                borderRightColor: colors.border,
                paddingTop: Math.max(insets.top, 16) + 16,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
          >
            <View style={styles.panelInner}>
              <View className="flex-row items-center gap-3">
                <Image
                  source={images.logo}
                  style={{ width: 44, height: 44, borderRadius: 12 }}
                  resizeMode="cover"
                />
                <AppText
                  className="text-2xl tracking-wide"
                  style={{
                    fontFamily: "PlusJakartaSans_800ExtraBold",
                    color: colors.foreground,
                  }}
                >
                  Election Watch
                </AppText>
              </View>

              <View className="mt-3">
                <AppText
                  className="mb-1 text-[11px] uppercase"
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    letterSpacing: 2.2,
                    color: colors.mutedForeground,
                  }}
                >
                  Help Center
                </AppText>
                <Pressable
                  className="flex-row items-center gap-3 rounded-xl px-2 py-2.5"
                  onPress={() => setOpen(false)}
                >
                  <HelpCircle size={16} color={colors.mutedForeground} />
                  <AppText
                    className="text-sm"
                    style={{ color: colors.foreground }}
                  >
                    FAQ | Ask a question
                  </AppText>
                </Pressable>
              </View>

              <View className="mt-10 gap-8">
                <View>
                  <AppText
                    className="mb-3 text-[11px] uppercase"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      letterSpacing: 2.2,
                      color: colors.mutedForeground,
                    }}
                  >
                    APP PREFERENCES
                  </AppText>
                  <View
                    className="flex-row items-center justify-between rounded-xl border px-3 py-3"
                    style={{
                      borderColor: colors.border,
                      backgroundColor: colors.card,
                    }}
                  >
                    <AppText
                      className="text-sm"
                      style={{
                        fontFamily: "PlusJakartaSans_500Medium",
                        color: colors.foreground,
                      }}
                    >
                      {isDark ? "Dark Mode" : "Light Mode"}
                    </AppText>
                    <Switch
                      value={isDark}
                      onValueChange={(value) =>
                        void setMode(value ? "dark" : "light")
                      }
                      trackColor={{
                        false: colors.muted,
                        true: BrandColors.electionNavy,
                      }}
                      thumbColor="#ffffff"
                    />
                  </View>
                </View>

                <View>
                  <AppText
                    className="mb-3 text-[11px] uppercase"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      letterSpacing: 2.2,
                      color: colors.mutedForeground,
                    }}
                  >
                    App Info
                  </AppText>
                  <Pressable
                    className="flex-row items-center gap-3 rounded-xl px-2 py-2.5"
                    onPress={() => setOpen(false)}
                  >
                    <Info size={16} color={colors.mutedForeground} />
                    <AppText
                      className="text-sm"
                      style={{ color: colors.foreground }}
                    >
                      About
                    </AppText>
                  </Pressable>
                </View>
              </View>

              <View
                className="mt-auto border-t pt-5"
                style={{ borderTopColor: colors.border }}
              >
                <AppText
                  className="text-xs uppercase"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    letterSpacing: 1.4,
                    color: colors.foreground,
                  }}
                >
                  BROUGHT TO YOU BY ASSANLAYE
                </AppText>
                <AppText
                  className="mt-1 text-xs"
                  style={{ color: colors.mutedForeground }}
                >
                  Crafted with ❤️ by Alassan Saine
                </AppText>
              </View>
            </View>
          </Animated.View>

          <Pressable
            style={styles.scrim}
            onPress={() => setOpen(false)}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    flexDirection: "row",
  },
  panel: {
    height: "100%",
    width: "88%",
    maxWidth: 384,
    borderRightWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 24,
  },
  panelInner: {
    flex: 1,
  },
  scrim: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
});
