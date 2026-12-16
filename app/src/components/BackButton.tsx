import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { ChevronLeft } from "lucide-react-native";

import { ICON_STROKE } from "@/constants/icons";
import { useThemeColors } from "@/hooks/useThemeColors";

type Variant = "default" | "onDark";

type Props = {
  onPress: () => void;
  /** `onDark` — white chevron on a soft dark disc (hero / banner). */
  variant?: Variant;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * Shared back control — ChevronLeft at the app outline weight.
 * Use everywhere instead of one-off ArrowLeft / raw ChevronLeft.
 */
export function BackButton({
  onPress,
  variant = "default",
  accessibilityLabel = "Go back",
  style,
}: Props) {
  const { colors } = useThemeColors();
  const onDark = variant === "onDark";

  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full"
      style={[
        onDark ? { backgroundColor: "rgba(0,0,0,0.35)" } : null,
        style,
      ]}
    >
      <ChevronLeft
        size={24}
        color={onDark ? "#ffffff" : colors.foreground}
        strokeWidth={ICON_STROKE}
        absoluteStrokeWidth
      />
    </Pressable>
  );
}
