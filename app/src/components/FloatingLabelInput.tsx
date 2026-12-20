import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
} from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";

type Props = Omit<TextInputProps, "placeholder" | "placeholderTextColor"> & {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
};

/**
 * Netflix-style floating label — label sits inside the field and shrinks
 * upward on focus / when there is a value (no border strike-through).
 */
export function FloatingLabelInput({
  label,
  value,
  onChangeText,
  onFocus,
  onBlur,
  editable = true,
  style,
  ...rest
}: Props) {
  const { colors } = useThemeColors();
  const [focused, setFocused] = useState(false);
  const floated = focused || value.length > 0;
  const progress = useRef(new Animated.Value(floated ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: floated ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [floated, progress]);

  const labelTop = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 8],
  });
  const labelSize = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 12],
  });
  const labelColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [
      colors.mutedForeground,
      focused ? colors.primary : colors.mutedForeground,
    ],
  });

  return (
    <View
      style={[
        styles.field,
        {
          backgroundColor: colors.muted,
          borderColor: focused ? colors.primary : colors.border,
          borderWidth: focused ? 1.5 : 1,
        },
        !editable && styles.fieldDisabled,
      ]}
    >
      <Animated.Text
        pointerEvents="none"
        style={[
          styles.label,
          {
            top: labelTop,
            fontSize: labelSize,
            color: labelColor,
          },
        ]}
      >
        {label}
      </Animated.Text>
      <TextInput
        {...rest}
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholder=""
        style={[
          styles.input,
          { color: colors.foreground },
          Platform.OS === "web" ? webInputReset : null,
          style,
        ]}
      />
    </View>
  );
}

/** RN Web-only outline reset. `outlineStyle: "solid"` with zero width is valid TextStyle. */
const webInputReset: TextStyle = {
  outlineWidth: 0,
  outlineStyle: "solid",
  outlineColor: "transparent",
};

const styles = StyleSheet.create({
  field: {
    position: "relative",
    minHeight: 56,
    borderRadius: 6,
    paddingHorizontal: 14,
    justifyContent: "flex-end",
  },
  fieldDisabled: {
    opacity: 0.7,
  },
  label: {
    position: "absolute",
    left: 14,
    right: 14,
    fontFamily: "Manrope_400Regular",
    includeFontPadding: false,
  },
  input: {
    fontFamily: "Manrope_500Medium",
    fontSize: 16,
    lineHeight: 20,
    paddingTop: 22,
    paddingBottom: 10,
    paddingHorizontal: 0,
    margin: 0,
  },
});
