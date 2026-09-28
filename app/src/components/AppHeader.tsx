import { Pressable, View } from "react-native";
import { BellRing } from "lucide-react-native";

import { AppMenu } from "@/components/AppMenu";
import { AppText } from "@/components/AppText";
import { useThemeColors } from "@/hooks/useThemeColors";

export function AppHeader() {
  const { colors } = useThemeColors();

  return (
    <View
      className="h-16 flex-row items-center gap-3 border-b px-3"
      style={{
        backgroundColor: colors.card,
        borderBottomColor: colors.border,
      }}
    >
      <AppMenu />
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
        className="h-10 w-10 items-center justify-center rounded-full"
      >
        <View>
          <BellRing size={22} color={colors.foreground} />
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
              3
            </AppText>
          </View>
        </View>
      </Pressable>
    </View>
  );
}
