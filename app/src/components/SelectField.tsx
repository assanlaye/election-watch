import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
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
};

export function SelectField({
  value,
  options,
  onChange,
  compact = false,
  large = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const { colors } = useThemeColors();
  const selected = useMemo(
    () => options.find((option) => option.value === value),
    [options, value],
  );

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className="flex-row items-center justify-between rounded-lg px-3"
        style={{
          backgroundColor: colors.muted,
          flex: compact || large ? undefined : 1,
          width: compact || large ? "100%" : undefined,
          height: large ? 46 : compact ? 40 : 48,
          paddingHorizontal: large ? 14 : 12,
        }}
      >
        <AppText
          numberOfLines={1}
          className={`mr-2 flex-1 ${compact || large ? "text-base" : "text-lg"}`}
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            color: colors.foreground,
          }}
        >
          {selected?.label ?? value}
        </AppText>
        <ChevronDown
          size={compact ? 16 : large ? 18 : 20}
          color={colors.mutedForeground}
        />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end bg-black/40"
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="max-h-[60%] rounded-t-2xl border-t px-2 pb-6 pt-3"
            style={{
              backgroundColor: colors.card,
              borderTopColor: colors.border,
            }}
          >
            <View className="mb-2 items-center">
              <View
                className="h-1 w-10 rounded-full"
                style={{ backgroundColor: colors.border }}
              />
            </View>
            <ScrollView>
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
                    className="rounded-xl px-4 py-3"
                    style={{
                      opacity: option.disabled ? 0.45 : 1,
                      backgroundColor: active ? colors.muted : "transparent",
                    }}
                  >
                    <AppText
                      style={{
                        fontFamily: active
                          ? "PlusJakartaSans_700Bold"
                          : "PlusJakartaSans_500Medium",
                        color: colors.foreground,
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
            source={resolveCandidatePhoto(uri)}
            style={{ width: "100%", height: "70%", borderRadius: 12 }}
            contentFit="contain"
            accessibilityLabel={alt}
          />
        ) : null}
      </Pressable>
    </Modal>
  );
}
