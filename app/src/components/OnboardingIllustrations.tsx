import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Image, useWindowDimensions, View, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/AppText";
import { CandidateCard } from "@/components/CandidateCard";
import { LiveElectionCard } from "@/components/LiveElectionCard";
import { candidateProfiles, images } from "@/constants/images";
import { dummyUserAppData } from "@/data/dummy";
import { ELECTION_YEAR, type Announcement } from "@/data/types";

/** Short cycle list — fewer swaps = smoother onboarding slide. */
const ONBOARDING_UNIONS = [
  "UTGSU",
  "AESSA",
  "ECOMANSA",
  "LSA",
  "ITCA",
  "SoSHSA",
] as const;

const UNION_CYCLE_MS = 4200;

const p = candidateProfiles;

type Frame = {
  source: number | string | { uri: string };
  size: number;
  top: number;
  left: number;
};

function portraitShadow(size: number) {
  return {
    width: size,
    height: size,
    borderRadius: size / 2,
    overflow: "hidden" as const,
    backgroundColor: "#1c2438",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  };
}

function PortraitImage({ source, size }: { source: Frame["source"]; size: number }) {
  return (
    <Image
      source={
        typeof source === "number" || typeof source === "string"
          ? (source as number)
          : source
      }
      style={{ width: size, height: size }}
      resizeMode="cover"
    />
  );
}

/** Static honeycomb portrait at a fixed hex slot. */
function StaticPortrait({
  source,
  size,
  left,
  top,
}: {
  source: Frame["source"];
  size: number;
  left: number;
  top: number;
}) {
  return (
    <View
      style={{
        position: "absolute",
        left,
        top,
        ...portraitShadow(size),
      }}
    >
      <PortraitImage source={source} size={size} />
    </View>
  );
}

function HoneycombCluster({
  center,
  ring,
}: {
  center: Frame["source"];
  ring: Frame["source"][];
}) {
  const { width: windowW } = useWindowDimensions();
  const width = Math.min(windowW, 440);
  const height = width * 1.08;
  const size = width * 0.3;
  const centerSize = width * 0.34;
  const cx = width / 2;
  const cy = height / 2;
  const radius = width * 0.36;
  const angles = [-90, -30, 30, 90, 150, 210];

  return (
    <View
      style={{
        width,
        height,
        alignSelf: "center",
        justifyContent: "center",
      }}
    >
      {ring.map((source, index) => {
        const angle = (angles[index]! * Math.PI) / 180;
        return (
          <StaticPortrait
            key={`ring-${index}`}
            source={source}
            size={size}
            left={cx + Math.cos(angle) * radius - size / 2}
            top={cy + Math.sin(angle) * radius - size / 2}
          />
        );
      })}
      <StaticPortrait
        source={center}
        size={centerSize}
        left={cx - centerSize / 2}
        top={cy - centerSize / 2}
      />
    </View>
  );
}

/**
 * Hexagonal honeycomb: 1 center + 6 around.
 * 4 Alliance + 3 Coalition portraits.
 * Faraba campus is painted behind this cluster on onboarding slide 1.
 */
export function LiveResultsCluster(_props?: { animateEntrance?: boolean }) {
  return (
    <HoneycombCluster
      center={p["ismaila fadera"]}
      ring={[
        p["adama ndow"], // Alliance
        p["ousman a. baldeh"], // Coalition
        p["fatou darboe"], // Alliance
        p["seray sidibeh"], // Coalition
        p["musa badjie"], // Coalition
        p["nyima sanyang"], // Alliance
      ]}
    />
  );
}

/** Compact card height — tuck the last row under the white onboarding sheet. */
export const CANDIDATES_LIST_BURY = 150;

const STAGGER_MS = 110;
const STAGGER_BASE_MS = 120;
const STAGGER_DUR_MS = 560;
const STAGGER_EASE = Easing.bezier(0.22, 1, 0.36, 1);
/** Start below final seat — rise bottom → top while sliding in from a side. */
const STAGGER_FROM_Y = 56;
/** Off-screen horizontal travel (alternates left / right per card). */
const STAGGER_FROM_X = 72;

/**
 * One-shot stagger: each card enters from the bottom and from alternating
 * left/right edges, then settles into place.
 */
function StaggerIn({
  index,
  play,
  children,
}: {
  index: number;
  play: boolean;
  children: ReactNode;
}) {
  const fromLeft = index % 2 === 0;
  const startX = play ? (fromLeft ? -STAGGER_FROM_X : STAGGER_FROM_X) : 0;
  const opacity = useSharedValue(play ? 0 : 1);
  const translateX = useSharedValue(startX);
  const translateY = useSharedValue(play ? STAGGER_FROM_Y : 0);
  const started = useRef(false);

  useEffect(() => {
    if (!play || started.current) return;
    started.current = true;
    const delay = STAGGER_BASE_MS + index * STAGGER_MS;
    const timing = { duration: STAGGER_DUR_MS, easing: STAGGER_EASE };
    opacity.value = withDelay(delay, withTiming(1, timing));
    translateX.value = withDelay(delay, withTiming(0, timing));
    translateY.value = withDelay(delay, withTiming(0, timing));
  }, [index, opacity, play, translateX, translateY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
}

/**
 * Meet the Candidates — cards cascade in one-by-one (onboarding only).
 * Uses shared-value stagger so parent re-renders can't wipe visibility.
 */
export function CandidatesCluster({
  animateEntrance = false,
}: {
  animateEntrance?: boolean;
}) {
  const playEntrance = useRef(animateEntrance).current;
  const { candidates } = dummyUserAppData;

  const preview = useMemo(() => {
    const names = [
      "Ismaila Fadera",
      "Ousman A. Baldeh",
      "Fatou Darboe",
      "Assiatou Jallow",
      "Musa Badjie",
    ];
    return names
      .map((name) => candidates.find((c) => c.name === name))
      .filter((c): c is NonNullable<typeof c> => !!c);
  }, [candidates]);

  const byPosition = useMemo(() => {
    const map: Record<string, typeof candidates> = {};
    for (const c of candidates) {
      (map[c.position] ??= []).push(c);
    }
    for (const key of Object.keys(map)) {
      map[key]!.sort((a, b) => b.votes - a.votes);
    }
    return map;
  }, [candidates]);

  const { width: windowW } = useWindowDimensions();
  // Full-bleed frost so the fade touches both screen edges (no side gutters).
  const fadeH = Math.round(CANDIDATES_LIST_BURY * 3.4);

  return (
    <View
      pointerEvents="none"
      style={{ width: windowW, alignSelf: "center" }}
    >
      <View style={{ gap: 10, paddingHorizontal: 16 }}>
        <StaggerIn index={0} play={playEntrance}>
          <View
            style={{
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 25,
            }}
          >
            <Image
              source={images.utgsuLogo}
              style={{
                width: 72,
                height: 72,
                borderRadius: 36,
                backgroundColor: "#FFFFFF",
              }}
              resizeMode="cover"
            />
          </View>
        </StaggerIn>
        {preview.map((candidate, index) => (
          <StaggerIn
            key={candidate.id}
            index={index + 1}
            play={playEntrance}
          >
            <CandidateCard
              candidate={candidate}
              positionCandidates={
                byPosition[candidate.position] ?? [candidate]
              }
              compact
            />
          </StaggerIn>
        ))}
      </View>

      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: fadeH,
        }}
      >
        <LinearGradient
          colors={[
            "rgba(255,255,255,0)",
            "rgba(255,255,255,0.22)",
            "rgba(255,255,255,0.55)",
            "rgba(255,255,255,0.82)",
            "rgba(255,255,255,0.96)",
          ]}
          locations={[0, 0.2, 0.45, 0.72, 1]}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );
}

/** iPhone-style lock-screen / banner notification. */
function OnboardingNotifCard({
  item,
  timeLabel = "now",
  elevated = true,
}: {
  item: Announcement;
  timeLabel?: string;
  /** Front banner gets a stronger shadow; rear peek stays visually under it. */
  elevated?: boolean;
}) {
  return (
    <View
      style={{
        backgroundColor: "rgba(255,255,255,0.92)",
        borderRadius: 14,
        paddingVertical: 14,
        paddingHorizontal: 15,
        shadowColor: "#000",
        shadowOpacity: elevated ? 0.12 : 0.06,
        shadowRadius: elevated ? 8 : 4,
        shadowOffset: { width: 0, height: elevated ? 3 : 2 },
        elevation: elevated ? 4 : 1,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
        <Image
          source={images.logo}
          style={{
            width: 34,
            height: 34,
            borderRadius: 7,
          }}
          resizeMode="cover"
        />

        <View style={{ flex: 1, minWidth: 0, paddingTop: 0 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 5,
            }}
          >
            <AppText
              numberOfLines={1}
              style={{
                flex: 1,
                fontFamily: "PlusJakartaSans_600SemiBold",
                fontSize: 11,
                letterSpacing: 0.2,
                color: "rgba(60,60,67,0.6)",
                textTransform: "uppercase",
              }}
            >
              Election Watch
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 11,
                color: "rgba(60,60,67,0.55)",
                marginLeft: 8,
              }}
            >
              {timeLabel}
            </AppText>
          </View>

          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              fontSize: 13,
              lineHeight: 18,
              color: "#000000",
            }}
          >
            {item.title}
          </AppText>
          <AppText
            numberOfLines={2}
            style={{
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 12,
              lineHeight: 16,
              color: "rgba(60,60,67,0.85)",
              marginTop: 4,
            }}
          >
            {item.body}
          </AppText>
        </View>
      </View>
    </View>
  );
}

/** How much of the LiveElectionCard tucks under the white sheet (LED panel hidden). */
export const VOTE_CARD_BURY = 128;

const NOTIF_EASE = Easing.bezier(0.22, 1, 0.36, 1);
const NOTIF_MS = 420;
const NOTIF_BACK_DELAY = 60;
const NOTIF_FRONT_DELAY = 140;
const CARD_FADE_DELAY = 20;

function FadeSlideIn({
  play,
  delay,
  fromY,
  fromX = 0,
  restOpacity = 1,
  scale = 1,
  style,
  children,
}: {
  play: boolean;
  delay: number;
  fromY: number;
  /** Slide in from left (negative) or right (positive). */
  fromX?: number;
  restOpacity?: number;
  scale?: number;
  style?: ViewStyle;
  children: ReactNode;
}) {
  const opacity = useSharedValue(play ? 0 : restOpacity);
  const translateX = useSharedValue(play ? fromX : 0);
  const translateY = useSharedValue(play ? fromY : 0);
  const started = useRef(false);

  useEffect(() => {
    if (!play || started.current) return;
    started.current = true;
    const timing = { duration: NOTIF_MS, easing: NOTIF_EASE };
    opacity.value = withDelay(
      delay,
      withTiming(restOpacity, timing),
    );
    translateX.value = withDelay(delay, withTiming(0, timing));
    translateY.value = withDelay(delay, withTiming(0, timing));
  }, [delay, fromX, opacity, play, restOpacity, translateX, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale },
    ],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

/**
 * Vote from home — stacked iPhone notifications + LiveElectionCard docked
 * at the bottom so only the title row + Vote pill peek above the sheet.
 * Shared-value entrance settles once and stays put across parent re-renders.
 */
export function VoteFromHomeVisual({
  animateEntrance = false,
}: {
  animateEntrance?: boolean;
}) {
  const playEntrance = useRef(animateEntrance).current;
  const { width: windowW } = useWindowDimensions();
  // Match the full-bleed onboarding sheet width below
  const width = windowW;
  const height = Math.round(Math.min(windowW * 1.05, 480));
  const front = dummyUserAppData.announcements.find((a) => a.id === "a3");
  const back = dummyUserAppData.announcements.find((a) => a.id === "a1");

  const [unionIndex, setUnionIndex] = useState(0);
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval> | undefined;
    // Delay first swap until entrance settles — avoids fighting the slide-in.
    const startId = setTimeout(() => {
      intervalId = setInterval(() => {
        setUnionIndex((i) => (i + 1) % ONBOARDING_UNIONS.length);
      }, UNION_CYCLE_MS);
    }, playEntrance ? 900 : 0);
    return () => {
      clearTimeout(startId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [playEntrance]);
  const unionLabel = ONBOARDING_UNIONS[unionIndex] ?? "UTGSU";

  const cardOpacity = useSharedValue(playEntrance ? 0 : 1);
  const cardY = useSharedValue(playEntrance ? 24 : 0);
  const cardStarted = useRef(false);
  useEffect(() => {
    if (!playEntrance || cardStarted.current) return;
    cardStarted.current = true;
    const timing = { duration: 480, easing: NOTIF_EASE };
    cardOpacity.value = withDelay(CARD_FADE_DELAY, withTiming(1, timing));
    cardY.value = withDelay(CARD_FADE_DELAY, withTiming(0, timing));
  }, [cardOpacity, cardY, playEntrance]);
  const cardStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ translateY: cardY.value }],
  }));

  return (
    <View
      pointerEvents="none"
      style={{
        width,
        height,
        alignSelf: "stretch",
      }}
    >
      {front || back ? (
        <View
          style={{
            position: "absolute",
            top: 8,
            left: 20,
            right: 20,
            zIndex: 2,
            height: 200,
          }}
        >
          {/* Faded peek — enters from left + bottom */}
          {back ? (
            <FadeSlideIn
              play={playEntrance}
              delay={NOTIF_BACK_DELAY}
              fromY={28}
              fromX={-36}
              restOpacity={0.72}
              scale={0.98}
              style={{
                position: "absolute",
                top: 36,
                left: 6,
                right: 6,
                zIndex: 1,
              }}
            >
              <OnboardingNotifCard
                item={back}
                timeLabel="2m ago"
                elevated={false}
              />
            </FadeSlideIn>
          ) : null}

          {/* Solid white banner — enters from right + bottom */}
          {front ? (
            <FadeSlideIn
              play={playEntrance}
              delay={NOTIF_FRONT_DELAY}
              fromY={32}
              fromX={36}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                zIndex: 3,
              }}
            >
              <OnboardingNotifCard item={front} timeLabel="now" elevated />
            </FadeSlideIn>
          ) : null}
        </View>
      ) : null}

      {/* Full-bleed card — docks under the sheet; no side gutters */}
      <Animated.View
        style={[
          {
            position: "absolute",
            left: 0,
            right: 0,
            width,
            bottom: -VOTE_CARD_BURY,
            zIndex: 3,
          },
          cardStyle,
        ]}
      >
        <LiveElectionCard
          union={unionLabel}
          year={ELECTION_YEAR}
          preview
        />
      </Animated.View>
    </View>
  );
}
