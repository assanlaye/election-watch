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
      className="h-16 flex-row items-center gap-2 border-b px-3"
      style={{
        backgroundColor: colors.card,
        borderBottomColor: colors.border,
      }}
    >
      <UserProfileButton />
      <AppText
        className="ml-1 flex-1 truncate text-xl tracking-wide"
        numberOfLines={1}
        style={{
          fontFamily: "PlusJakartaSans_700Bold",
          color: colors.foreground,
        }}
      >
        ELECTION WATCH
      </AppText>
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
  );
}
