import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeOut,
  interpolate,
  interpolateColor,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/AppText";
import {
  CANDIDATES_LIST_BURY,
  CandidatesCluster,
  LiveResultsCluster,
  ReadyCluster,
  VOTE_CARD_BURY,
  VoteFromHomeVisual,
} from "@/components/OnboardingIllustrations";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { setOnboardingDone } from "@/lib/storage";

const BUTTON_BG = "#162B5A";
const BUTTON_FG = "#FFFFFF";
const CARD_BG = "#F4F6FA";

/** Overlapping crossfade — no blank gap between slides */
const CROSS_MS = 560;
const CROSS_EASE = Easing.bezier(0.22, 1, 0.36, 1);

const slides = [
  {
    title: "All-in-one live election updates",
    description:
      "Follow campus races in real time with vote counts, leaderboards, and clear position breakdowns.",
    Cluster: LiveResultsCluster,
  },
  {
    title: "Meet the Candidates",
    description:
      "Explore real profiles, parties, and manifestos so you know who you're supporting before results roll in.",
    Cluster: CandidatesCluster,
  },
  {
    title: "Vote from anywhere",
    description: "Cast your ballot for campus leaders — no queues, just your choice.",
    Cluster: VoteFromHomeVisual,
  },
  {
    title: "Stay close to every campus race",
    description:
      "Get announcements, party contacts, and election news so you never miss what matters at UTG.",
    Cluster: ReadyCluster,
  },
] as const;

function Dot({
  index,
  current,
  onPress,
}: {
  index: number;
  current: number;
  onPress: () => void;
}) {
  const progress = useSharedValue(index === current ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(index === current ? 1 : 0, {
      damping: 18,
      stiffness: 220,
      mass: 0.7,
    });
  }, [current, index, progress]);

  const style = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [8, 28]),
    backgroundColor: interpolateColor(
      progress.value,
      [0, 1],
      ["#C8D0DE", BrandColors.electionNavy],
    ),
  }));

  return (
    <Pressable onPress={onPress} hitSlop={10}>
      <Animated.View style={[styles.dot, style]} />
    </Pressable>
  );
}

export default function OnboardingScreen() {
  const [current, setCurrent] = useState(0);
  const [outgoing, setOutgoing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();

  // 0 → 1 during an overlapping crossfade
  const cross = useSharedValue(1);
  const overlapping = useSharedValue(0);
  const cascadeIn = useSharedValue(0); // incoming is candidates list
  const voteBg = useSharedValue(0);

  const slide = slides[current];
  const outSlide = outgoing != null ? slides[outgoing] : null;
  const isFirst = current === 0 && outgoing == null;
  const isLast = current === slides.length - 1;
  const isCandidatesSlide = current === 1 || outgoing === 1;
  const isVoteSlide = current === 2;
  const Cluster = slide.Cluster;
  const OutgoingCluster = outSlide?.Cluster;
  // Always light — campus photos (and the green fallback) are dark.
  const chromeColor = "rgba(255,255,255,0.95)";
  const candidatesBury = isCandidatesSlide ? CANDIDATES_LIST_BURY : 0;
  const voteBury = isVoteSlide ? VOTE_CARD_BURY : 0;

  const endCrossfade = useCallback(() => {
    setOutgoing(null);
    overlapping.value = 0;
    cross.value = 1;
    cascadeIn.value = 0;
    setBusy(false);
  }, [cascadeIn, cross, overlapping]);

  const animateTo = useCallback(
    (next: number) => {
      if (busy || next === current || next < 0 || next >= slides.length) return;
      setBusy(true);

      const from = current;
      setOutgoing(from);
      setCurrent(next);

      overlapping.value = 1;
      // Candidates + vote visuals own their entrance (footer-like for vote card)
      cascadeIn.value = next === 1 || next === 2 ? 1 : 0;
      cross.value = 0;

      voteBg.value = withTiming(next === 2 ? 1 : 0, {
        duration: CROSS_MS,
        easing: CROSS_EASE,
      });

      cross.value = withTiming(
        1,
        { duration: CROSS_MS, easing: CROSS_EASE },
        (finished) => {
          if (finished) runOnJS(endCrossfade)();
        },
      );
    },
    [busy, cascadeIn, cross, current, endCrossfade, overlapping, voteBg],
  );

  const finish = async () => {
    await setOnboardingDone();
    router.replace("/sign-in");
  };

  const outgoingClusterStyle = useAnimatedStyle(() => {
    if (overlapping.value === 0) return { opacity: 0 };
    const t = cross.value;
    return {
      opacity: interpolate(t, [0, 0.85], [1, 0], Extrapolation.CLAMP),
      transform: [
        {
          scale: interpolate(t, [0, 1], [1, 0.94], Extrapolation.CLAMP),
        },
        {
          translateY: interpolate(t, [0, 1], [0, -14], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const incomingClusterStyle = useAnimatedStyle(() => {
    if (overlapping.value === 0) {
      return { opacity: 1, transform: [{ scale: 1 }, { translateY: 0 }] };
    }
    // Candidates / vote handle their own entrance — keep wrapper fully visible
    if (cascadeIn.value === 1) {
      return { opacity: 1, transform: [{ scale: 1 }, { translateY: 0 }] };
    }
    const t = cross.value;
    return {
      opacity: interpolate(t, [0.15, 1], [0, 1], Extrapolation.CLAMP),
      transform: [
        {
          scale: interpolate(t, [0, 1], [0.96, 1], Extrapolation.CLAMP),
        },
        {
          translateY: interpolate(t, [0, 1], [16, 0], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const outgoingCopyStyle = useAnimatedStyle(() => {
    if (overlapping.value === 0) return { opacity: 0 };
    const t = cross.value;
    return {
      opacity: interpolate(t, [0, 0.55], [1, 0], Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(t, [0, 1], [0, -10], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const incomingCopyStyle = useAnimatedStyle(() => {
    if (overlapping.value === 0) {
      return { opacity: 1, transform: [{ translateY: 0 }] };
    }
    const t = cross.value;
    return {
      opacity: interpolate(t, [0.25, 0.95], [0, 1], Extrapolation.CLAMP),
      transform: [
        {
          translateY: interpolate(t, [0.25, 1], [12, 0], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const farabaStyle = useAnimatedStyle(() => ({
    opacity: interpolate(voteBg.value, [0, 1], [0.72, 0], Extrapolation.CLAMP),
  }));

  const lifestyleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(voteBg.value, [0, 1], [0, 0.88], Extrapolation.CLAMP),
  }));

  const scrimStyle = useAnimatedStyle(() => ({
    opacity: interpolate(voteBg.value, [0, 1], [1, 0], Extrapolation.CLAMP),
  }));

  return (
    <View style={styles.root}>
      {/*
        Use Animated.Image (not Image inside opacity-animated Views).
        Release/Fabric often fails to composite bitmap children when only
        the wrapper opacity is driven by Reanimated — leaving the green root.
      */}
      <View style={styles.campusBg} pointerEvents="none">
        <Animated.Image
          source={images.utgFaraba}
          style={[
            styles.campusImage,
            { width: winW, height: winH, opacity: 0.72 },
            farabaStyle,
          ]}
          resizeMode="cover"
        />
        <Animated.Image
          source={images.onboardingVoteHome}
          style={[
            styles.campusImage,
            {
              width: winW,
              height: winH * 1.08,
              top: -winH * 0.08,
              opacity: 0,
            },
            lifestyleStyle,
          ]}
          resizeMode="cover"
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.photoScrim, { opacity: 1 }, scrimStyle]}
        />
      </View>

      <View
        style={[styles.stage, { paddingTop: insets.top + 28 }]}
        pointerEvents="box-none"
      >
        <View style={styles.topBar} pointerEvents="box-none">
          <View style={styles.topBarSide}>
            {!isFirst ? (
              <Animated.View
                entering={FadeIn.duration(220)}
                exiting={FadeOut.duration(160)}
              >
                <Pressable
                  onPress={() => animateTo(current - 1)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  style={styles.backBtn}
                  disabled={busy}
                >
                  <ChevronLeft
                    size={22}
                    color={BrandColors.electionNavy}
                    strokeWidth={2.5}
                  />
                </Pressable>
              </Animated.View>
            ) : null}
          </View>

          <View style={[styles.topBarSide, { alignItems: "flex-end" }]}>
            {!isLast ? (
              <Pressable
                onPress={() => void finish()}
                hitSlop={10}
                disabled={busy}
              >
                <AppText style={[styles.skip, { color: chromeColor }]}>
                  Skip
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View
          pointerEvents="none"
          style={[
            styles.clusterWrap,
            isVoteSlide
              ? {
                  justifyContent: "flex-end",
                  marginBottom: -voteBury,
                  paddingBottom: 0,
                }
              : null,
            isCandidatesSlide
              ? {
                  justifyContent: "flex-end",
                  marginBottom: -candidatesBury,
                  paddingBottom: 0,
                }
              : null,
          ]}
        >
          {OutgoingCluster ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.clusterLayer,
                outgoing === 1 || outgoing === 2
                  ? styles.clusterLayerBottom
                  : null,
                outgoingClusterStyle,
              ]}
            >
              <OutgoingCluster />
            </Animated.View>
          ) : null}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.clusterLayer,
              current === 1 || current === 2
                ? styles.clusterLayerBottom
                : null,
              incomingClusterStyle,
            ]}
          >
            <Cluster />
          </Animated.View>
        </View>
      </View>

      <View
        style={[
          styles.card,
          { paddingBottom: Math.max(insets.bottom, 16) + 12 },
        ]}
      >
        <View style={styles.copyStack} pointerEvents="box-none">
          {outSlide ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.copyLayer, styles.copyOutgoing, outgoingCopyStyle]}
            >
              <AppText style={styles.title}>{outSlide.title}</AppText>
              <AppText style={styles.description}>{outSlide.description}</AppText>
            </Animated.View>
          ) : null}
          <Animated.View
            pointerEvents="box-none"
            style={[styles.copyLayer, incomingCopyStyle]}
          >
            <AppText style={styles.title}>{slide.title}</AppText>
            <AppText style={styles.description}>{slide.description}</AppText>
          </Animated.View>
        </View>

        <View style={styles.dots}>
          {slides.map((_, index) => (
            <Dot
              key={index}
              index={index}
              current={current}
              onPress={() => animateTo(index)}
            />
          ))}
        </View>

        {/*
          Navy fill on a View (always paints). Pressable fills it with
          collapsable={false} so Android doesn't shrink the hit target to the label.
        */}
        <View style={styles.ctaChrome}>
          <Pressable
            onPress={() => {
              if (busy) return;
              if (isLast) void finish();
              else animateTo(current + 1);
            }}
            accessibilityRole="button"
            accessibilityLabel={isLast ? "Get Started" : "Continue"}
            android_ripple={{ color: "rgba(255,255,255,0.14)" }}
            collapsable={false}
            style={({ pressed }) => [
              styles.ctaPressable,
              pressed ? styles.ctaPressed : null,
            ]}
          >
            <AppText style={styles.ctaLabel} pointerEvents="none">
              {isLast ? "Get Started" : "Continue"}
            </AppText>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#1a2a1a",
  },
  campusBg: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  campusImage: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  photoScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8, 14, 28, 0.32)",
  },
  stage: {
    flex: 1,
    zIndex: 1,
    overflow: "visible",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  topBarSide: {
    width: 44,
    alignItems: "flex-start",
    justifyContent: "center",
    minHeight: 36,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  skip: {
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 14,
  },
  clusterWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  clusterLayer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  clusterLayerBottom: {
    justifyContent: "flex-end",
  },
  card: {
    backgroundColor: CARD_BG,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingHorizontal: 28,
    paddingTop: 28,
    zIndex: 2,
    elevation: 12,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
  },
  copyStack: {
    minHeight: 118,
    position: "relative",
  },
  copyLayer: {
    width: "100%",
  },
  copyOutgoing: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
  },
  title: {
    fontFamily: "PlusJakartaSans_800ExtraBold",
    fontSize: 28,
    lineHeight: 34,
    color: "#0F1729",
    letterSpacing: -0.4,
  },
  description: {
    marginTop: 12,
    marginBottom: 4,
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 15,
    lineHeight: 23,
    color: "#5B6475",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 20,
  },
  dot: {
    height: 8,
    borderRadius: 999,
  },
  ctaChrome: {
    height: 56,
    borderRadius: 999,
    backgroundColor: BUTTON_BG,
    alignSelf: "stretch",
    overflow: "hidden",
  },
  ctaPressable: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaPressed: {
    backgroundColor: "#0F1F45",
  },
  ctaLabel: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 16,
    lineHeight: 20,
    color: BUTTON_FG,
    textAlign: "center",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
});
