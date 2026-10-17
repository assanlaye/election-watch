import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { BellRing } from "lucide-react-native";

import { AppMenu } from "@/components/AppMenu";
import { AppText } from "@/components/AppText";
import { UserProfileButton } from "@/components/UserProfileButton";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";

export function AppHeader() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const {
    data: { announcements },
  } = usePublicAppData();
  const count = announcements.length;

  return (
    <View
      className="h-16 flex-row items-center justify-between border-b px-3"
      style={{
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
