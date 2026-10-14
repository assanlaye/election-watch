import { useEffect, useMemo } from "react";
import { Dimensions, Image, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  Easing,
  Extrapolation,
  FadeIn,
  FadeInDown,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/AppText";
import { CandidateCard } from "@/components/CandidateCard";
import { LiveElectionCard } from "@/components/LiveElectionCard";
import { candidateProfiles, images } from "@/constants/images";
import { dummyUserAppData } from "@/data/dummy";
import { ELECTION_TITLE, ELECTION_YEAR, type Announcement } from "@/data/types";

const p = candidateProfiles;
const SCREEN_W = Dimensions.get("window").width;

type Frame = {
  source: number | string | { uri: string };
  size: number;
  top: number;
  left: number;
};

const ORBIT_PERIOD_MS = 28000;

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

/** Fixed hub portrait — pops in, stays put. */
function CenterPortrait({
  source,
  size,
  hubX,
  hubY,
}: {
  source: Frame["source"];
  size: number;
  hubX: number;
  hubY: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      50,
      withSpring(1, { damping: 13, stiffness: 160, mass: 0.8 }),
    );
  }, [progress]);

  const style = useAnimatedStyle(() => {
    const t = progress.value;
    return {
      opacity: interpolate(t, [0, 0.2, 1], [0, 1, 1], Extrapolation.CLAMP),
      transform: [
        {
          scale: interpolate(t, [0, 1], [0.45, 1], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: hubX - size / 2,
          top: hubY - size / 2,
          ...portraitShadow(size),
        },
        style,
      ]}
    >
      <PortraitImage source={source} size={size} />
    </Animated.View>
  );
}

/**
 * Ring portrait — blooms out from the hub, then slowly orbits while staying upright.
 */
function OrbitPortrait({
  source,
  size,
  hubX,
  hubY,
  radius,
  baseAngleDeg,
  index,
  orbit,
}: {
  source: Frame["source"];
  size: number;
  hubX: number;
  hubY: number;
  radius: number;
  baseAngleDeg: number;
  index: number;
  orbit: Animated.SharedValue<number>;
}) {
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withDelay(
      160 + index * 75,
      withSpring(1, { damping: 15, stiffness: 140, mass: 0.8 }),
    );
  }, [enter, index]);

  const style = useAnimatedStyle(() => {
    const t = enter.value;
    const angle =
      ((baseAngleDeg + orbit.value * 360) * Math.PI) / 180;
    const r = radius * interpolate(t, [0, 1], [0.2, 1], Extrapolation.CLAMP);
    return {
      opacity: interpolate(t, [0, 0.15, 1], [0, 1, 1], Extrapolation.CLAMP),
      transform: [
        { translateX: Math.cos(angle) * r },
        { translateY: Math.sin(angle) * r },
        {
          scale: interpolate(t, [0, 1], [0.55, 1], Extrapolation.CLAMP),
        },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: hubX - size / 2,
          top: hubY - size / 2,
          ...portraitShadow(size),
        },
        style,
      ]}
    >
      <PortraitImage source={source} size={size} />
    </Animated.View>
  );
}

function HoneycombCluster({
  center,
  ring,
}: {
  center: Frame["source"];
  ring: Frame["source"][];
}) {
  const width = Math.min(SCREEN_W, 440);
  const height = width * 1.08;
  const size = width * 0.3;
  const centerSize = width * 0.34;
  const cx = width / 2;
  const cy = height / 2;
  const radius = width * 0.36;
  const angles = [-90, -30, 30, 90, 150, 210];

  const orbit = useSharedValue(0);

  useEffect(() => {
    // Start orbit after the ring has mostly assembled
    orbit.value = withDelay(
      900,
      withRepeat(
        withTiming(1, {
          duration: ORBIT_PERIOD_MS,
          easing: Easing.linear,
        }),
        -1,
        false,
      ),
    );
  }, [orbit]);

  return (
    <View
      style={{
        width,
        height,
        alignSelf: "center",
        justifyContent: "center",
      }}
    >
      {/* Ring under center so hub stays on top */}
      {ring.map((source, index) => (
        <OrbitPortrait
          key={`orbit-${index}`}
          source={source}
          size={size}
          hubX={cx}
          hubY={cy}
          radius={radius}
          baseAngleDeg={angles[index]!}
          index={index}
          orbit={orbit}
        />
      ))}
      <CenterPortrait
        source={center}
        size={centerSize}
        hubX={cx}
        hubY={cy}
      />
    </View>
  );
}

/**
 * Hexagonal honeycomb: 1 center + 6 around.
 * 4 Alliance + 3 Coalition portraits.
 * Faraba campus is painted behind this cluster on onboarding slide 1.
 */
export function LiveResultsCluster() {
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

const STAGGER_MS = 70;
const STAGGER_BASE_MS = 40;

/**
 * Meet the Candidates — cards cascade in one-by-one (onboarding only).
 */
export function CandidatesCluster() {
  const { candidates } = dummyUserAppData;

  const preview = useMemo(() => {
    const names = [
      "Ismaila Fadera",
      "Ousman A. Baldeh",
      "Fatou Darboe",
      "Assiatou Jallow",
      "Adama Ndow",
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

  const width = Math.min(SCREEN_W - 40, 360);
  const fadeH = Math.round(CANDIDATES_LIST_BURY * 2.4);

  return (
    <View style={{ width, alignSelf: "center" }}>
      <View style={{ gap: 10 }}>
        {preview.map((candidate, index) => (
          <Animated.View
            key={candidate.id}
            entering={FadeInDown.delay(STAGGER_BASE_MS + index * STAGGER_MS)
              .duration(520)
              .easing(Easing.out(Easing.cubic))
              .withInitialValues({
                opacity: 0,
                transform: [{ translateY: 26 }, { scale: 0.97 }],
              })}
          >
            <CandidateCard
              candidate={candidate}
              positionCandidates={
                byPosition[candidate.position] ?? [candidate]
              }
              compact
            />
          </Animated.View>
        ))}
      </View>

      <Animated.View
        pointerEvents="none"
        entering={FadeIn.delay(
          STAGGER_BASE_MS + preview.length * STAGGER_MS + 40,
        ).duration(480)}
        style={{
          position: "absolute",
          left: -20,
          right: -20,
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
      </Animated.View>
    </View>
  );
}

export function ReadyCluster() {
  return (
    <HoneycombCluster
      center={p["ebrima dem ndow"]}
      ring={[
        p["paul m. sanneh"], // Alliance
        p["alieu jallow"], // Coalition
        p["fatou kinneh sanyang"], // Alliance
        p["cherno m.b. jallow"], // Coalition
        p["omar m. bah"], // Coalition
        p["vivian mendy"], // Alliance
      ]}
    />
  );
}

/** iPhone-style lock-screen / banner notification. */
function OnboardingNotifCard({
  item,
  timeLabel = "now",
}: {
  item: Announcement;
  timeLabel?: string;
}) {
  return (
    <View
      style={{
        backgroundColor: "rgba(255,255,255,0.92)",
        borderRadius: 20,
        paddingVertical: 15,
        paddingHorizontal: 16,
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 11 }}>
        <Image
          source={images.logo}
          style={{
            width: 38,
            height: 38,
            borderRadius: 9,
          }}
          resizeMode="cover"
        />

        <View style={{ flex: 1, minWidth: 0, paddingTop: 0 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 2,
            }}
          >
            <AppText
              numberOfLines={1}
              style={{
                flex: 1,
                fontFamily: "PlusJakartaSans_600SemiBold",
                fontSize: 12,
                letterSpacing: 0.15,
                color: "rgba(60,60,67,0.6)",
                textTransform: "uppercase",
              }}
            >
              Election Watch
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 12,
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
              fontSize: 15,
              lineHeight: 19,
              color: "#000000",
            }}
          >
            {item.title}
          </AppText>
          <AppText
            numberOfLines={2}
            style={{
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 13,
              lineHeight: 17,
              color: "rgba(60,60,67,0.85)",
              marginTop: 2,
            }}
          >
            {item.body}
          </AppText>
        </View>
      </View>
    </View>
  );
}

/** How much of the LiveElectionCard tucks under the white sheet (countdown hidden). */
export const VOTE_CARD_BURY = 78;

/**
 * Vote from home — stacked iPhone notifications + LiveElectionCard docked
 * at the bottom so only the title row + Vote pill peek above the sheet.
 */
export function VoteFromHomeVisual() {
  const width = SCREEN_W;
  const height = Math.round(Math.min(SCREEN_W * 1.08, 460));
  const front = dummyUserAppData.announcements.find((a) => a.id === "a3");
  const back = dummyUserAppData.announcements.find((a) => a.id === "a1");

  return (
    <View
      style={{
        width,
        height,
        alignSelf: "center",
      }}
    >
      {front || back ? (
        <View
          style={{
            position: "absolute",
            top: -48,
            left: 32,
            right: 32,
            zIndex: 2,
            height: 180,
          }}
        >
          {/* Back banner drops first, then front stacks on top */}
          {back ? (
            <Animated.View
              entering={FadeInDown.delay(140)
                .springify()
                .damping(15)
                .stiffness(170)
                .mass(0.8)
                .withInitialValues({
                  opacity: 0,
                  transform: [{ translateY: -56 }, { scale: 0.9 }],
                })}
              style={{
                position: "absolute",
                top: 32,
                left: 14,
                right: 14,
                opacity: 0.88,
                zIndex: 1,
                transform: [{ scale: 0.97 }],
              }}
            >
              <OnboardingNotifCard item={back} timeLabel="2m ago" />
            </Animated.View>
          ) : null}

          {front ? (
            <Animated.View
              entering={FadeInDown.delay(320)
                .springify()
                .damping(13)
                .stiffness(180)
                .mass(0.75)
                .withInitialValues({
                  opacity: 0,
                  transform: [{ translateY: -64 }, { scale: 0.88 }],
                })}
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                zIndex: 2,
              }}
            >
              <OnboardingNotifCard item={front} timeLabel="now" />
            </Animated.View>
          ) : null}
        </View>
      ) : null}

      {/* Docked under the white sheet — edge-to-edge, title + Vote peek */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 3,
          shadowColor: "#000",
          shadowOpacity: 0.22,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 8 },
          elevation: 10,
        }}
      >
        <LiveElectionCard union={ELECTION_TITLE} year={ELECTION_YEAR} />
      </View>
    </View>
  );
}
