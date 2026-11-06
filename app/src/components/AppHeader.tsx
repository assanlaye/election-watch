import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BellRing } from "lucide-react-native";

import { AppMenu } from "@/components/AppMenu";
import { AppText } from "@/components/AppText";
import { UserProfileButton } from "@/components/UserProfileButton";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";

const HEADER_ROW_HEIGHT = 56;

export function AppHeader() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const {
    data: { announcements },
  } = usePublicAppData();
  const count = announcements.length;
  // Extra gap below the notch / status bar so the title clears the device frame.
  const topPad = Math.max(insets.top, 12) + 10;

  return (
    <View
      className="flex-row items-center justify-between border-b px-3"
      style={{
        paddingTop: topPad,
        height: HEADER_ROW_HEIGHT + topPad,
        backgroundColor: colors.card,
        borderBottomColor: colors.border,
      }}
    >
      <View className="z-10 w-10 items-start justify-center">
        <UserProfileButton />
      </View>

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: topPad,
          height: HEADER_ROW_HEIGHT,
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

      <View className="z-10 flex-row items-center gap-1">
        <Pressable
          accessibilityLabel="Announcements"
          onPress={() => router.push("/announcements")}
          className="h-10 w-10 items-center justify-center rounded-full"
          hitSlop={8}
        >
          <View>
            <BellRing size={22} color={colors.foreground} />
            {count > 0 ? (
              <View
                className="absolute -right-1 -top-1 h-[12px] min-w-[12px] items-center justify-center rounded-full px-0.5"
                style={{ backgroundColor: "#ef4444" }}
              >
                <AppText
                  className="text-[9px] leading-none"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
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
  );
}
