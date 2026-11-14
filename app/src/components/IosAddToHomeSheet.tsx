import { Modal, Pressable, View } from "react-native";
import { Share, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { BrandColors } from "@/constants/themeColors";

type Props = {
  visible: boolean;
  onClose: () => void;
};

/** Safari-only Add to Home Screen steps (no native install API on iOS). */
export function IosAddToHomeSheet({ visible, onClose }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(15, 23, 41, 0.4)",
          // @ts-expect-error RN Web
          outline: "none",
          outlineStyle: "none",
          outlineWidth: 0,
          boxShadow: "none",
        }}
      >
        <Pressable
          style={{ flex: 1 }}
          onPress={onClose}
          accessibilityLabel="Dismiss"
        />
        <View
          style={{
            backgroundColor: "#ffffff",
            borderTopLeftRadius: 22,
            borderTopRightRadius: 22,
            borderWidth: 0,
            paddingHorizontal: 20,
            paddingTop: 14,
            paddingBottom: Math.max(insets.bottom, 16) + 6,
            gap: 12,
            overflow: "hidden",
            // @ts-expect-error RN Web
            outline: "none",
            outlineStyle: "none",
            outlineWidth: 0,
            boxShadow: "none",
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 36,
              height: 4,
              borderRadius: 999,
              backgroundColor: "#D9DEE8",
            }}
          />

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 17,
                color: BrandColors.electionNavy,
              }}
            >
              Add to Home Screen
            </AppText>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityLabel="Close"
              style={{
                height: 32,
                width: 32,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "#F4F6F9",
              }}
            >
              <X size={16} color="#5B6475" />
            </Pressable>
          </View>

          <AppText
            style={{
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 14,
              lineHeight: 20,
              color: "#5B6475",
            }}
          >
            On iPhone, open this site in Safari, then:
          </AppText>

          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  height: 28,
                  width: 28,
                  borderRadius: 8,
                  backgroundColor: "#EEF1F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Share size={15} color={BrandColors.electionNavy} />
              </View>
              <AppText
                style={{
                  flex: 1,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  color: "#0f1729",
                }}
              >
                Tap Share
              </AppText>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  height: 28,
                  width: 28,
                  borderRadius: 8,
                  backgroundColor: "#EEF1F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 12,
                    color: BrandColors.electionNavy,
                  }}
                >
                  2
                </AppText>
              </View>
              <AppText
                style={{
                  flex: 1,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  color: "#0f1729",
                }}
              >
                Choose Add to Home Screen
              </AppText>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  height: 28,
                  width: 28,
                  borderRadius: 8,
                  backgroundColor: "#EEF1F6",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 12,
                    color: BrandColors.electionNavy,
                  }}
                >
                  3
                </AppText>
              </View>
              <AppText
                style={{
                  flex: 1,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  color: "#0f1729",
                }}
              >
                Tap Add
              </AppText>
            </View>
          </View>

          <Pressable
            onPress={onClose}
            style={{
              marginTop: 4,
              borderRadius: 14,
              paddingVertical: 14,
              alignItems: "center",
              backgroundColor: BrandColors.electionNavy,
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 15,
                color: "#ffffff",
              }}
            >
              Got it
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
