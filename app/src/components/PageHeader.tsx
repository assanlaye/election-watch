import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useRouter } from "expo-router";

import { AppText } from "@/components/AppText";
import { useThemeColors } from "@/hooks/useThemeColors";

type Props = {
  title: string;
  showBack?: boolean;
  /** Optional control opposite the title (e.g. chart view toggle). */
  right?: ReactNode;
};

export function PageHeader({ title, showBack = false, right }: Props) {
  const router = useRouter();
  const { colors } = useThemeColors();

  return (
    <View className="px-4 pb-2 pt-3">
      <View className="flex-row items-center gap-3">
        {showBack ? (
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            className="rounded-full p-1"
            style={{ marginLeft: -4 }}
          >
            <ArrowLeft size={22} color={colors.foreground} />
          </Pressable>
        ) : null}
        <AppText
          className="min-w-0 flex-1 text-2xl tracking-tight"
          numberOfLines={1}
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            color: colors.foreground,
          }}
        >
          {title}
        </AppText>
        {right ? <View className="shrink-0">{right}</View> : null}
      </View>
    </View>
  );
}
