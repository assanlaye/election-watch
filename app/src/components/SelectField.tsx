import { useMemo, useState, type ReactNode } from "react";
import { ICON_STROKE } from "@/constants/icons";
import { Modal, Platform, Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { ChevronDown } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { resolveCandidatePhoto } from "@/constants/images";
import { useThemeColors } from "@/hooks/useThemeColors";

export type SelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type Props = {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  compact?: boolean;
  large?: boolean;
  /** Optional leading icon inside the pill (reference-style). */
  icon?: ReactNode;
  accessibilityLabel?: string;
};

/**
 * Modern pill select — white face, soft border, optional leading icon,
 * chevron trailing; navy focus ring while the sheet is open.
 */
export function SelectField({
  value,
  options,
  onChange,
  compact = false,
  large = false,
  icon,
  accessibilityLabel,
}: Props) {
  const [open, setOpen] = useState(false);
  const { colors, isDark } = useThemeColors();
  const selected = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );

  const height = large ? 48 : compact ? 42 : 48;
  // Elevated face so pills lift off the card/header surface in dark mode.
  const faceBg = isDark ? colors.elevated : "#FFFFFF";
  const borderIdle = isDark ? colors.border : "#E4E7EE";
  const borderFocus = isDark
    ? "rgba(107,154,255,0.55)"
    : "rgba(22,43,90,0.28)";
  const glow = isDark
    ? "transparent"
    : open
      ? "rgba(22,43,90,0.12)"
      : "transparent";
  // RN Web uses CSS flex (min-width:0 by default) and different font metrics
  // than Yoga on native — keep icon/chevron from collapsing and give the
  // face a stable min height so browser previews match the installed app.
  const isWeb = Platform.OS === "web";

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? selected?.label ?? value}
        style={{
          flex: compact || large ? undefined : 1,
          width: compact || large ? "100%" : undefined,
          minWidth: 0,
          height,
          minHeight: height,
          flexDirection: "row",
          alignItems: "center",
          gap: isWeb ? 8 : 10,
          paddingLeft: icon ? (isWeb ? 16 : 14) : 16,
          paddingRight: isWeb ? 14 : 12,
          borderRadius: 999,
          backgroundColor: faceBg,
          borderWidth: 1.5,
          borderColor: open ? borderFocus : borderIdle,
          shadowColor: isDark ? "#000000" : "#162B5A",
          shadowOpacity: open ? (isDark ? 0.35 : 0.12) : isDark ? 0.2 : 0.06,
          shadowRadius: open ? 10 : 6,
          shadowOffset: { width: 0, height: 2 },
          elevation: open ? 3 : 1,
          flexShrink: 1,
        }}
      >
        {/* Focus ring layer */}
        {open ? (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: -3,
              right: -3,
              bottom: -3,
              left: -3,
              borderRadius: 999,
              borderWidth: 3,
              borderColor: glow,
            }}
          />
        ) : null}

        {icon ? (
          <View
            style={{
              width: 22,
              height: 22,
              flexShrink: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {icon}
          </View>
        ) : null}

        <AppText
          numberOfLines={1}
          style={{
            flex: 1,
            flexShrink: 1,
            minWidth: 0,
            fontFamily: "Manrope_600SemiBold",
            fontSize: compact ? 14 : large ? 15 : 15,
            color: colors.foreground,
            includeFontPadding: false,
            ...(isWeb ? { lineHeight: compact ? 18 : 20 } : {}),
          }}
        >
          {selected?.label ?? value}
        </AppText>

        <View style={{ flexShrink: 0 }}>
          <ChevronDown
            size={compact ? 16 : 18}
            color={isDark ? colors.foreground : colors.mutedForeground}
            strokeWidth={ICON_STROKE}
          />
        </View>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={{
            flex: 1,
            justifyContent: "flex-end",
            backgroundColor: "rgba(0,0,0,0.4)",
          }}
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              maxHeight: "60%",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 12,
              paddingTop: 12,
              paddingBottom: 28,
              backgroundColor: isDark ? colors.elevated : colors.card,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <View style={{ alignItems: "center", marginBottom: 10 }}>
              <View
                style={{
                  width: 40,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: colors.border,
                }}
              />
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {options.map((option) => {
                const active = option.value === value;
                return (
                  <Pressable
                    key={option.value}
                    disabled={option.disabled}
                    onPress={() => {
                      if (option.disabled) return;
                      onChange(option.value);
                      setOpen(false);
                    }}
                    style={{
                      opacity: option.disabled ? 0.45 : 1,
                      borderRadius: 14,
                      paddingVertical: 14,
                      paddingHorizontal: 16,
                      marginBottom: 4,
                      backgroundColor: active
                        ? isDark
                          ? "rgba(107,154,255,0.14)"
                          : "rgba(22,43,90,0.08)"
                        : "transparent",
                    }}
                  >
                    <AppText
                      style={{
                        fontFamily: active
                          ? "Manrope_700Bold"
                          : "Manrope_500Medium",
                        fontSize: 15,
                        color: active
                          ? colors.primary
                          : colors.foreground,
                      }}
                    >
                      {option.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function PhotoPreviewModal({
  uri,
  alt,
  onClose,
}: {
  uri: string | number | { uri?: string } | null;
  alt?: string;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={uri !== null && uri !== undefined}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 items-center justify-center bg-black/85 px-4"
        onPress={onClose}
      >
        {uri !== null && uri !== undefined ? (
          <Image
            source={resolveCandidatePhoto(uri, "circle", alt)}
            style={{ width: "100%", height: "70%", borderRadius: 12 }}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={0}
            accessibilityLabel={alt}
          />
        ) : null}
      </Pressable>
    </Modal>
  );
}
