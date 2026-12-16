import { useCallback, useEffect, useState } from "react";
import { ICON_STROKE } from "@/constants/icons";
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
  VoteFromHomeVisual,
} from "@/components/OnboardingIllustrations";
import { PillArrowButton } from "@/components/PillArrowButton";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { setOnboardingDone } from "@/lib/storage";

const BUTTON_BG = BrandColors.electionNavy;
const CARD_BG = "#F4F6FA";
/** Fixed left column so Continue never reflows when Back appears. */
const BACK_SLOT = 52;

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

function buryForSlide(index: number) {
  return index === 1 ? CANDIDATES_LIST_BURY : 0;
}

export default function OnboardingScreen() {
  const [current, setCurrent] = useState(0);
  const [outgoing, setOutgoing] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [clusterMountKey, setClusterMountKey] = useState(0);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = useWindowDimensions();

  const cross = useSharedValue(1);
  const overlapping = useSharedValue(0);
  const cascadeIn = useSharedValue(0);
  const voteBg = useSharedValue(0);
  /** Must be shared — JS closures go stale mid-crossfade and shove slide 1 down. */
  const incomingBury = useSharedValue(0);
  const outgoingBury = useSharedValue(0);

  const slide = slides[current];
  const outSlide = outgoing != null ? slides[outgoing] : null;
  // Use current only — tying to `outgoing` flashed Back on slide 1 during return.
  const isFirst = current === 0;
  const isLast = current === slides.length - 1;
  const Cluster = slide.Cluster;
  const OutgoingCluster = outSlide?.Cluster;
  const chromeColor = "rgba(255,255,255,0.95)";
  // Animate whenever candidates/vote is the active slide (remount key handles replay).
  const animateEntrance = current === 1 || current === 2;

  const endCrossfade = useCallback(() => {
    setOutgoing(null);
    overlapping.value = 0;
    cross.value = 1;
    cascadeIn.value = 0;
    outgoingBury.value = 0;
    setBusy(false);
  }, [cascadeIn, cross, overlapping, outgoingBury]);

  const animateTo = useCallback(
    (next: number) => {
      if (busy || next === current || next < 0 || next >= slides.length) return;
      setBusy(true);

      const from = current;
      // Pin bury on the UI thread BEFORE React paints, so slide 0 never inherits 150.
      overlapping.value = 1;
      cascadeIn.value = next === 1 || next === 2 ? 1 : 0;
      incomingBury.value = buryForSlide(next);
      outgoingBury.value = buryForSlide(from);
      cross.value = 0;

      // Remount every incoming cluster so honeycomb resets after candidates bury.
      setClusterMountKey((k) => k + 1);
      setOutgoing(from);
      setCurrent(next);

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
    [
      busy,
      cascadeIn,
      cross,
      current,
      endCrossfade,
      incomingBury,
      overlapping,
      outgoingBury,
      voteBg,
    ],
  );

  const finish = async () => {
    await setOnboardingDone();
    // Association picker comes immediately after the last onboarding slide.
    router.replace({ pathname: "/vote", params: { purpose: "setup" } });
  };

  const outgoingClusterStyle = useAnimatedStyle(() => {
    if (overlapping.value === 0) return { opacity: 0 };
    const t = cross.value;
    return {
      opacity: interpolate(t, [0, 0.85], [1, 0], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(t, [0, 1], [1, 0.94], Extrapolation.CLAMP) },
        {
          translateY:
            outgoingBury.value +
            interpolate(t, [0, 1], [0, -14], Extrapolation.CLAMP),
        },
      ],
    };
  });

  const incomingClusterStyle = useAnimatedStyle(() => {
    const bury = incomingBury.value;
    if (overlapping.value === 0) {
      return {
        opacity: 1,
        transform: [{ scale: 1 }, { translateY: bury }],
      };
    }
    if (cascadeIn.value === 1) {
      return {
        opacity: 1,
        transform: [{ scale: 1 }, { translateY: bury }],
      };
    }
    const t = cross.value;
    return {
      opacity: interpolate(t, [0.15, 1], [0, 1], Extrapolation.CLAMP),
      transform: [
        { scale: interpolate(t, [0, 1], [0.96, 1], Extrapolation.CLAMP) },
        {
          translateY:
            bury + interpolate(t, [0, 1], [16, 0], Extrapolation.CLAMP),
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
      <View style={styles.campusBg} pointerEvents="none">
        <Animated.Image
          source={images.utgFaraba}
          style={[
            styles.campusImage,
            { width: winW, height: winH },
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
            },
            lifestyleStyle,
          ]}
          resizeMode="cover"
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.photoScrim, scrimStyle]}
        />
      </View>

      <View
        style={[styles.stage, { paddingTop: insets.top + 24 }]}
        pointerEvents="box-none"
      >
        <View style={styles.topBar} pointerEvents="box-none">
          <View style={styles.topBarSide} />
          <View style={[styles.topBarSide, { alignItems: "flex-end" }]}>
            {!isLast ? (
              <Pressable
                onPress={() => void finish()}
                hitSlop={10}
                disabled={busy}
                style={styles.skipBtn}
              >
                <AppText style={[styles.skip, { color: chromeColor }]}>
                  Skip
                </AppText>
              </Pressable>
            ) : null}
          </View>
        </View>

        <View pointerEvents="none" style={styles.clusterWrap}>
          {OutgoingCluster ? (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.clusterLayer,
                outgoing === 1 || outgoing === 2
                  ? styles.clusterLayerBottom
                  : styles.clusterLayerRaised,
                outgoingClusterStyle,
              ]}
            >
              <OutgoingCluster animateEntrance={false} />
            </Animated.View>
          ) : null}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.clusterLayer,
              current === 1 || current === 2
                ? styles.clusterLayerBottom
                : styles.clusterLayerRaised,
              incomingClusterStyle,
            ]}
          >
            <Cluster
              key={`in-${current}-${clusterMountKey}`}
              animateEntrance={animateEntrance}
            />
          </Animated.View>
        </View>
      </View>

      <View
        style={[
          styles.card,
          { paddingBottom: Math.max(insets.bottom, 12) + 32 },
        ]}
      >
        <View style={styles.copyStack} pointerEvents="box-none">
          {outSlide ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.copyLayer, styles.copyOutgoing, outgoingCopyStyle]}
            >
              <AppText style={styles.title}>{outSlide.title}</AppText>
              <AppText style={styles.description}>
                {outSlide.description}
              </AppText>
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

        <View style={[styles.ctaRow, !isFirst ? styles.ctaRowWithBack : null]}>
          {!isFirst ? (
            <Pressable
              onPress={() => animateTo(current - 1)}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Back"
              disabled={busy}
              style={({ pressed }) => [
                styles.backBtn,
                busy ? styles.ctaDisabled : null,
                pressed ? { opacity: 0.85 } : null,
              ]}
            >
              <ChevronLeft
                size={22}
                color={BrandColors.electionNavy}
                strokeWidth={ICON_STROKE}
              />
            </Pressable>
          ) : null}

          <View style={styles.ctaPillSlot}>
            <PillArrowButton
              label={isLast ? "Get Started" : "Continue"}
              backgroundColor={BUTTON_BG}
              centerLabel
              disabled={busy}
              onPress={() => {
                if (busy) return;
                if (isLast) void finish();
                else animateTo(current + 1);
              }}
              style={styles.ctaPill}
            />
          </View>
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
    marginBottom: 4,
    minHeight: 44,
  },
  topBarSide: {
    minWidth: 72,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  backBtn: {
    width: BACK_SLOT,
    height: BACK_SLOT,
    borderRadius: BACK_SLOT / 2,
    flexGrow: 0,
    flexShrink: 0,
    backgroundColor: "#EEF1F6",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(22, 43, 90, 0.12)",
  },
  ctaRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    width: "100%",
  },
  ctaRowWithBack: {
    gap: 12,
  },
  /** Flex lives on a View — Pressable often ignores flex and stays content-sized. */
  ctaPillSlot: {
    flex: 1,
    minWidth: 0,
  },
  ctaPill: {
    width: "100%",
    alignSelf: "stretch",
  },
  ctaDisabled: {
    opacity: 0.55,
  },
  skipBtn: {
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  skip: {
    fontFamily: "Manrope_600SemiBold",
    fontSize: 15,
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
  /** Honeycomb — sit a bit lower so portraits clear Skip / status bar. */
  clusterLayerRaised: {
    justifyContent: "center",
    paddingTop: 28,
    paddingBottom: 48,
  },
  clusterLayerBottom: {
    justifyContent: "flex-end",
  },
  card: {
    width: "100%",
    alignSelf: "stretch",
    marginHorizontal: 0,
    backgroundColor: CARD_BG,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 26,
    zIndex: 2,
    elevation: 16,
    shadowColor: "#000",
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
  },
  copyStack: {
    // Fixed height so every slide matches the first page sheet size
    // (title + up to 3 description lines).
    height: 118,
    position: "relative",
  },
  copyLayer: {
    width: "100%",
    height: "100%",
  },
  copyOutgoing: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
  },
  title: {
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 26,
    lineHeight: 32,
    color: "#0F1729",
    letterSpacing: -0.4,
  },
  description: {
    marginTop: 10,
    fontFamily: "Manrope_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: "#5B6475",
  },
  dots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 14,
  },
  dot: {
    height: 8,
    borderRadius: 999,
  },
});
