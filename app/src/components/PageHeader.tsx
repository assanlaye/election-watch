import type { ReactNode } from "react";
import { View } from "react-native";
import { type Href, useRouter } from "expo-router";

import { AppText } from "@/components/AppText";
import { BackButton } from "@/components/BackButton";
import { useThemeColors } from "@/hooks/useThemeColors";
import { goToParentOrBack } from "@/lib/navHistory";

type Props = {
  title: string;
  showBack?: boolean;
  /**
   * Explicit parent route. Prefer this over `router.back()` inside tabs —
   * Expo tab history often skips the real previous screen and lands on Home.
   */
  backTo?: Href;
  /** Optional control opposite the title (e.g. chart view toggle). */
  right?: ReactNode;
};

export function PageHeader({
  title,
  showBack = false,
  backTo,
  right,
}: Props) {
  const router = useRouter();
  const { colors } = useThemeColors();

  return (
    <View className="px-3 pb-2 pt-3">
      <View className="flex-row items-center gap-1">
        {showBack ? (
          <BackButton
            onPress={() => {
              if (backTo) {
                goToParentOrBack(router, backTo);
                return;
              }
              if (router.canGoBack()) {
                router.back();
                return;
              }
              router.replace("/home");
            }}
          />
        ) : null}
        <AppText
          className="min-w-0 flex-1 text-2xl tracking-tight"
          numberOfLines={1}
          style={{
            fontFamily: "Manrope_700Bold",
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
