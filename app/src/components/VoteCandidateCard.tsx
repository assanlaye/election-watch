import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { ICON_STROKE } from "@/constants/icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Circle, Eye } from "lucide-react-native";
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/AppText";
import { resolveCandidatePhoto } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import type { Candidate } from "@/data/types";

type Props = {
  candidate: Candidate;
  onVote?: () => void;
  votePending?: boolean;
  voteLocked: boolean;
  selected: boolean;
  animateSelection: boolean;
  reduceMotion: boolean;
  onView: () => void;
  height?: number;
  /** Share the visible space without a second layout pass on short slates. */
  fill?: boolean;
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const checkEntrance = FadeIn.duration(150);

/**
 * Full-bleed photo ballot card — name/party over image, Vote (solid) + View (outline).
 */
export function VoteCandidateCard({
  candidate,
  onVote,
  votePending = false,
  voteLocked,
  selected,
  animateSelection,
  reduceMotion,
  onView,
  height = 340,
  fill = false,
}: Props) {
  const compact = height < 280;
  const nameSize = compact ? 20 : 24;
  const padBottom = compact ? 12 : 16;
  const stackGap = compact ? 10 : 14;
  const btnPadY = compact ? 9 : 11;
  const pressScale = useSharedValue(1);
  const pressStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.get() }],
  }), [pressScale]);
  const entrance = animateSelection && !reduceMotion ? checkEntrance : undefined;

  return (
    <View
      style={{
        ...(fill ? { flexGrow: 1, flexBasis: 200, minHeight: 200 } : { height }),
        borderRadius: 20,
        overflow: "hidden",
        backgroundColor: "#1a1a1a",
      }}
    >
      <Image
        source={resolveCandidatePhoto(candidate.photo, "box", candidate.name)}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        contentFit="cover"
        contentPosition="top"
        cachePolicy="memory-disk"
        recyclingKey={candidate.id}
        transition={0}
      />

      <LinearGradient
        colors={[
          "transparent",
          "rgba(0,0,0,0.35)",
          "rgba(0,0,0,0.78)",
          "rgba(0,0,0,0.92)",
        ]}
        locations={[0.28, 0.5, 0.75, 1]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: "68%",
        }}
      />

      {selected ? (
        <Animated.View
          entering={entrance}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[StyleSheet.absoluteFill, styles.selectionOutline]}
        >
          <View style={styles.selectionBadge}>
            <Check size={14} color="#ffffff" strokeWidth={ICON_STROKE} />
          </View>
        </Animated.View>
      ) : null}

      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingHorizontal: 16,
          paddingBottom: padBottom,
          gap: stackGap,
        }}
      >
        <View style={{ gap: 3 }}>
          <AppText
            numberOfLines={2}
            style={{
              fontFamily: "Manrope_800ExtraBold",
              fontSize: nameSize,
              lineHeight: nameSize + 4,
              color: "#ffffff",
              letterSpacing: -0.3,
            }}
          >
            {candidate.name}
          </AppText>
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "Manrope_600SemiBold",
              fontSize: 12,
              color: "rgba(255,255,255,0.88)",
              letterSpacing: 1.2,
              textTransform: "uppercase",
            }}
          >
            {candidate.party}
          </AppText>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <AnimatedPressable
            onPress={onVote}
            onPressIn={() => {
              if (!reduceMotion) pressScale.set(withTiming(0.97, { duration: 80 }));
            }}
            onPressOut={() => {
              pressScale.set(withTiming(1, { duration: reduceMotion ? 0 : 110 }));
            }}
            disabled={!onVote || voteLocked}
            accessibilityRole="button"
            accessibilityLabel={selected ? `Selected: ${candidate.name}` : `Vote for ${candidate.name}`}
            accessibilityHint={selected && !voteLocked ? "Continues through the ballot" : undefined}
            accessibilityState={{
              disabled: !onVote || voteLocked,
              busy: votePending,
              selected,
            }}
            style={[
              {
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                borderRadius: 999,
                paddingVertical: btnPadY,
                paddingHorizontal: 14,
                backgroundColor: selected ? BrandColors.electionNavy : "#ffffff",
                opacity: onVote || selected ? 1 : 0.7,
              },
              pressStyle,
            ]}
          >
            <AppText
              numberOfLines={1}
              style={{
                fontFamily: "Manrope_700Bold",
                fontSize: 14,
                color: selected ? "#ffffff" : "#0f1729",
                flexShrink: 1,
              }}
            >
              {selected ? "Selected" : "Vote"}
            </AppText>
            <View
              style={{
                width: 22,
                height: 22,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {selected ? (
                <Animated.View entering={entrance}>
                  <Check size={16} color="#ffffff" strokeWidth={ICON_STROKE} />
                </Animated.View>
              ) : votePending ? (
                <ActivityIndicator size="small" color={BrandColors.electionNavy} />
              ) : (
                <Circle size={16} color="#0f1729" strokeWidth={ICON_STROKE} />
              )}
            </View>
          </AnimatedPressable>

          <Pressable
            onPress={onView}
            accessibilityRole="button"
            accessibilityLabel={`View ${candidate.name}`}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 999,
              paddingVertical: btnPadY,
              paddingHorizontal: 14,
              borderWidth: 1.5,
              borderColor: "rgba(255,255,255,0.95)",
              backgroundColor: "transparent",
            }}
          >
            <AppText
              style={{
                fontFamily: "Manrope_700Bold",
                fontSize: 14,
                color: "#ffffff",
              }}
            >
              View
            </AppText>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 1.5,
                borderColor: "rgba(255,255,255,0.95)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Eye size={12} color="#ffffff" strokeWidth={ICON_STROKE} />
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  selectionOutline: {
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.8)",
    borderRadius: 20,
    alignItems: "flex-end",
    padding: 12,
    zIndex: 1,
  },
  selectionBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    backgroundColor: BrandColors.electionNavy,
    alignItems: "center",
    justifyContent: "center",
  },
});
