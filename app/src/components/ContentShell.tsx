import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";

import { CONTENT_MAX } from "@/lib/layout";

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Extra horizontal padding (default 0 — screens keep their own px-4). */
  paddingHorizontal?: number;
  className?: string;
};

/**
 * Centers and caps content width on tablets. On phones it is full-width;
 * existing screen padding (px-4) is unchanged.
 */
export function ContentShell({
  children,
  style,
  paddingHorizontal = 0,
  className,
}: Props) {
  return (
    <View
      className={className}
      style={[
        {
          width: "100%",
          maxWidth: CONTENT_MAX,
          alignSelf: "center",
          paddingHorizontal,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
