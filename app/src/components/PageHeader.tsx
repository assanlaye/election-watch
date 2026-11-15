import { Pressable, View } from "react-native";
import { ArrowLeft } from "lucide-react-native";
import { useRouter } from "expo-router";

import { AppText } from "@/components/AppText";
import { useThemeColors } from "@/hooks/useThemeColors";

type Props = {
  title: string;
  showBack?: boolean;
};

export function PageHeader({ title, showBack = false }: Props) {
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
          className="text-2xl tracking-tight"
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            color: colors.foreground,
          }}
        >
          {title}
        </AppText>
      </View>
    </View>
  );
}
