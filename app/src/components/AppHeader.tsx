import { Platform, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { BellRing } from "lucide-react-native";

import { AppMenu } from "@/components/AppMenu";
import { AppText } from "@/components/AppText";
import { UserProfileButton } from "@/components/UserProfileButton";
import { useChromeSafeTop } from "@/hooks/useChromeSafeTop";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";

/** Standard mobile toolbar row (Material / iOS nav bar content). */
const HEADER_ROW_HEIGHT = 64;

export function AppHeader() {
  const router = useRouter();
  const topPad = useChromeSafeTop();
  const { colors } = useThemeColors();
  const {
    data: { announcements },
  } = usePublicAppData();
  const count = announcements.length;

  const headerStyle = {
    backgroundColor: colors.card,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    // Native: JS inset. Web: max(measured, CSS env) so a hidden / translucent
    // status bar cannot collapse padding under the notch.
    paddingTop:
      Platform.OS === "web"
        ? (`max(${topPad}px, env(safe-area-inset-top, 0px))` as unknown as number)
        : topPad,
  };

  return (
    <View style={headerStyle}>
      <View
        style={{
          height: HEADER_ROW_HEIGHT,
          paddingHorizontal: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ zIndex: 10, width: 40, alignItems: "flex-start" }}>
          <UserProfileButton />
        </View>

        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              fontSize: 15,
              letterSpacing: 0.6,
              color: colors.foreground,
            }}
          >
            ELECTION WATCH
          </AppText>
        </View>

        <View
          style={{
            zIndex: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Pressable
            accessibilityLabel="Announcements"
            onPress={() => router.push("/announcements")}
            style={{
              height: 40,
              width: 40,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 20,
            }}
            hitSlop={8}
          >
            <View>
              <BellRing size={22} color={colors.foreground} />
              {count > 0 ? (
                <View
                  style={{
                    position: "absolute",
                    right: -4,
                    top: -4,
                    minWidth: 12,
                    height: 12,
                    borderRadius: 6,
                    paddingHorizontal: 2,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#ef4444",
                  }}
                >
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 9,
                      lineHeight: 10,
                      color: "#ffffff",
                    }}
                  >
                    {count > 99 ? "99+" : String(count)}
                  </AppText>
                </View>
              ) : null}
            </View>
          </Pressable>
          <AppMenu />
        </View>
      </View>
    </View>
  );
}
