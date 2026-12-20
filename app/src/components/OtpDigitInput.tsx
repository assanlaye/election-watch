import { useEffect, useRef, useState } from "react";
import {
  Platform,
  type NativeSyntheticEvent,
  type TextInputKeyPressEventData,
  TextInput,
  type TextStyle,
  View,
} from "react-native";

import { useThemeColors } from "@/hooks/useThemeColors";

type Props = {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  editable?: boolean;
  autoFocus?: boolean;
};

/**
 * Classic 6-box OTP entry — digit per box, auto-advance, backspace, paste.
 */
export function OtpDigitInput({
  value,
  onChange,
  length = 6,
  editable = true,
  autoFocus = false,
}: Props) {
  const { colors } = useThemeColors();
  const inputs = useRef<(TextInput | null)[]>([]);
  const [focused, setFocused] = useState<number | null>(null);

  const digits = Array.from({ length }, (_, i) => value[i] ?? "");

  useEffect(() => {
    if (autoFocus && editable) {
      inputs.current[0]?.focus();
    }
  }, [autoFocus, editable]);

  const setDigitAt = (index: number, char: string) => {
    const next = digits.slice();
    next[index] = char;
    onChange(next.join("").slice(0, length));
  };

  const handleChange = (index: number, text: string) => {
    const cleaned = text.replace(/\D/g, "");

    // Paste of multiple digits into one box
    if (cleaned.length > 1) {
      const merged = (value.slice(0, index) + cleaned)
        .replace(/\D/g, "")
        .slice(0, length);
      onChange(merged);
      const focusAt = Math.min(merged.length, length - 1);
      inputs.current[focusAt]?.focus();
      return;
    }

    if (cleaned.length === 0) {
      setDigitAt(index, "");
      return;
    }

    setDigitAt(index, cleaned);
    if (index < length - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (
    index: number,
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
  ) => {
    if (e.nativeEvent.key !== "Backspace") return;
    if (digits[index]) {
      setDigitAt(index, "");
      return;
    }
    if (index > 0) {
      setDigitAt(index - 1, "");
      inputs.current[index - 1]?.focus();
    }
  };

  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "center",
        gap: 8,
      }}
    >
      {digits.map((digit, index) => {
        const isFocused = focused === index;
        return (
          <TextInput
            key={index}
            ref={(el) => {
              inputs.current[index] = el;
            }}
            value={digit}
            onChangeText={(text) => handleChange(index, text)}
            onKeyPress={(e) => handleKeyPress(index, e)}
            onFocus={() => setFocused(index)}
            onBlur={() => setFocused((f) => (f === index ? null : f))}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
            maxLength={length}
            editable={editable}
            selectTextOnFocus
            style={[
              {
                width: 40,
                height: 48,
                borderRadius: 12,
                borderWidth: 1.5,
                borderColor: isFocused ? colors.primary : colors.border,
                backgroundColor: colors.muted,
                textAlign: "center",
                fontSize: 18,
                fontFamily: "Manrope_700Bold",
                color: colors.foreground,
              },
              Platform.OS === "web" ? webInputReset : null,
            ]}
          />
        );
      })}
    </View>
  );
}

/** RN Web-only outline reset. `outlineStyle: "solid"` with zero width is valid TextStyle. */
const webInputReset: TextStyle = {
  outlineWidth: 0,
  outlineStyle: "solid",
  outlineColor: "transparent",
};
