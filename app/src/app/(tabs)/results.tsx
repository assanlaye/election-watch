import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { ICON_STROKE } from "@/constants/icons";
import { LinearGradient } from "expo-linear-gradient";
import { BarChart3, ChartPie, Columns3, Trophy } from "lucide-react-native";
import Animated, {
  Easing,
  FadeIn,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path, Text as SvgText } from "react-native-svg";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { ContentShell } from "@/components/ContentShell";
import { OfflineBanner } from "@/components/OfflineBanner";
import { PageHeader } from "@/components/PageHeader";
import { SelectField } from "@/components/SelectField";
import type { Candidate } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { usePublicStore } from "@/store/publicStore";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import {
  ITCA_PROGRAMS,
  UTGSU_STATION_FILTER_OPTIONS,
  utgsuStationForHome,
} from "@/constants/homeAssociations";
import { isUtgsuUnion } from "@/lib/electionIsolation";
import {
  BAR_FADE_LOCATIONS,
  TEAM_BLUE,
  TEAM_RED,
  getCandidateBarColor,
  getCandidateBarFadeColors,
  getPartyColor,
} from "@/lib/partyColors";
import {
  getPositionRank,
  positionsMatch,
  shortName,
  shortPosition,
} from "@/lib/positions";
import {
  computeSeatsStanding,
  winnersForParty,
  type SeatsStanding,
} from "@/lib/seatsStanding";

type ChartView = "bars" | "compare" | "donut" | "seats";

/** Same family as the admin charts (Recharts ease-out, ~1.1s). */
const BAR_WIDTH_EASE = Easing.out(Easing.cubic);
const BAR_FILL_MS = 1100;
const FADE_RISE_EASE = Easing.out(Easing.cubic);

const CHART_VIEWS: {
  id: ChartView;
  label: string;
  icon: typeof BarChart3;
}[] = [
  { id: "bars", label: "Race bars", icon: BarChart3 },
  { id: "compare", label: "Compare", icon: Columns3 },
  { id: "donut", label: "Donut", icon: ChartPie },
  { id: "seats", label: "Positions", icon: Trophy },
];

const normalizeLocationName = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/**
 * Votes for a candidate at a virtual polling station
 * (UTGSU campus codes SITC/SBPA/… or ITCA programs CS/IS/TELECOM).
 */
function votesForStationFilter(
  candidate: Candidate,
  filterValue: string,
): number {
  if (filterValue === "all") return candidate.votes;
  const byStation = candidate.votesByStation;
  // Older API builds omit per-station candidate tallies. Prefer election
  // totals over blank Results charts when a campus/program is selected.
  if (!byStation || Object.keys(byStation).length === 0) {
    return candidate.votes;
  }

  // UTGSU dropdown is campus codes; still accept association aliases (ITCA → SITC).
  const stationKey =
    utgsuStationForHome(filterValue) || filterValue.trim() || null;
  if (!stationKey) return 0;

  if (typeof byStation[stationKey] === "number") return byStation[stationKey]!;

  const want = normalizeLocationName(stationKey);
  let total = 0;
  let matched = false;
  for (const [station, n] of Object.entries(byStation)) {
    const norm = normalizeLocationName(station);
    // Exact match, or historic keys like "SBPA 1" / "SBPA 2".
    if (
      norm === want ||
      norm.startsWith(`${want} `) ||
      norm.endsWith(` ${want}`)
    ) {
      total += n;
      matched = true;
    }
  }
  return matched ? total : 0;
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function donutSlicePath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startAngle: number,
  endAngle: number,
) {
  const sweep = Math.max(0, Math.min(359.999, endAngle - startAngle));
  if (sweep <= 0) return "";
  const end = startAngle + sweep;
  const startOuter = polar(cx, cy, outerR, startAngle);
  const endOuter = polar(cx, cy, outerR, end);
  const startInner = polar(cx, cy, innerR, end);
  const endInner = polar(cx, cy, innerR, startAngle);
  const large = sweep > 180 ? 1 : 0;
  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${endInner.x} ${endInner.y}`,
    "Z",
  ].join(" ");
}

function ChartViewToggle({
  value,
  onChange,
}: {
  value: ChartView;
  onChange: (next: ChartView) => void;
}) {
  const { colors, isDark } = useThemeColors();

  return (
    <View
      className="flex-row items-center gap-0.5 rounded-2xl p-1"
      style={{ backgroundColor: isDark ? "#1c1c1c" : colors.muted }}
    >
      {CHART_VIEWS.map((view) => {
        const Icon = view.icon;
        const active = value === view.id;
        return (
          <Pressable
            key={view.id}
            onPress={() => onChange(view.id)}
            accessibilityRole="button"
            accessibilityLabel={view.label}
            accessibilityState={{ selected: active }}
            hitSlop={4}
            className="h-9 w-9 items-center justify-center rounded-xl"
            style={{
              backgroundColor: active
                ? isDark
                  ? "#ffffff"
                  : colors.primary
                : "transparent",
            }}
          >
            <Icon
              size={16}
              strokeWidth={ICON_STROKE}
              color={
                active
                  ? isDark
                    ? "#000000"
                    : "#ffffff"
                  : isDark
                    ? "#ffffff"
                    : colors.mutedForeground
              }
            />
          </Pressable>
        );
      })}
    </View>
  );
}

/** Soft opacity entrance (no translate — avoids bar “position jump”). */
function FadeInOnly({
  delayMs,
  durationMs = 420,
  style,
  children,
}: {
  delayMs: number;
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <Animated.View
      entering={FadeIn.duration(durationMs).delay(delayMs).easing(FADE_RISE_EASE)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Bar grow from the left via animated width (avoids scaleX transform-origin bugs on web).
 * Restarts only when `animKey` / target pct / delay change.
 */
function AnimatedFillBar({
  pct,
  delayMs,
  color,
  height,
  animKey,
}: {
  pct: number;
  delayMs: number;
  color: string;
  height: number;
  animKey: string;
}) {
  const progress = useSharedValue(0);
  const target = Math.max(0, Math.min(100, pct)) / 100;

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    const frame = requestAnimationFrame(() => {
      progress.value = withDelay(
        delayMs,
        withTiming(target, {
          duration: BAR_FILL_MS,
          easing: BAR_WIDTH_EASE,
        }),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimation(progress);
    };
  }, [animKey, delayMs, progress, target]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  return (
    <View style={{ height, width: "100%" }}>
      <Animated.View
        style={[
          fillStyle,
          {
            height: "100%",
            overflow: "hidden",
            borderRadius: 4,
          },
        ]}
      >
        <LinearGradient
          colors={getCandidateBarFadeColors(color)}
          locations={BAR_FADE_LOCATIONS}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={{ height: "100%", width: "100%" }}
        />
      </Animated.View>
    </View>
  );
}

function SeatsView({
  label,
  standing,
  campPair,
  campFaces,
  selectedParty,
  onSelectParty,
  colors,
  animKey,
}: {
  label: string;
  standing: SeatsStanding;
  campPair: {
    left: string;
    right: string;
    leftColor: string;
    rightColor: string;
  };
  campFaces: {
    left: Candidate | null;
    right: Candidate | null;
  };
  selectedParty: string;
  onSelectParty: (party: string) => void;
  colors: ReturnType<typeof useThemeColors>["colors"];
  animKey: string;
}) {
  const parties = [
    {
      name: campPair.left,
      seats: standing.byParty[campPair.left] || 0,
      color: campPair.leftColor,
      face: campFaces.left,
    },
    {
      name: campPair.right,
      seats: standing.byParty[campPair.right] || 0,
      color: campPair.rightColor,
      face: campFaces.right,
    },
  ];
  const winners = winnersForParty(standing, selectedParty);
  const activeColor =
    parties.find((p) => p.name === selectedParty)?.color || colors.primary;
  const router = useRouter();

  return (
    <FadeInOnly
      key={animKey}
      delayMs={40}
      durationMs={420}
      style={{ gap: 14 }}
    >
      <View className="flex-row items-center justify-between px-0.5">
        <AppText
          className="text-sm"
          style={{
            fontFamily: "Manrope_700Bold",
            color: colors.foreground,
          }}
        >
          {label}
        </AppText>
      </View>

      <View style={{ gap: 10 }}>
        {parties.map((party) => {
          const active = party.name === selectedParty;
          return (
            <Pressable
              key={party.name}
              onPress={() => onSelectParty(party.name)}
              accessibilityRole="radio"
              accessibilityLabel={`${party.name} positions`}
              accessibilityState={{ selected: active }}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                borderRadius: 14,
                borderWidth: active ? 2 : 1,
                borderColor: active ? party.color : colors.border,
                backgroundColor: colors.card,
                paddingVertical: 14,
                paddingHorizontal: 14,
              }}
            >
              <CandidatePhoto
                name={party.face?.name || party.name}
                photo={party.face?.photo}
                fallback="circle"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  borderWidth: active ? 2.5 : 2,
                  borderColor: active ? party.color : colors.border,
                }}
              />
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <AppText
                  numberOfLines={1}
                  style={{
                    fontFamily: "Manrope_700Bold",
                    fontSize: 15,
                    color: colors.foreground,
                  }}
                >
                  {party.name}
                </AppText>
                <AppText
                  style={{
                    fontFamily: "Manrope_500Medium",
                    fontSize: 12,
                    color: colors.mutedForeground,
                  }}
                >
                  {party.seats} position{party.seats === 1 ? "" : "s"}
                </AppText>
              </View>
              <AppText
                style={{
                  fontFamily: "Manrope_800ExtraBold",
                  fontSize: 22,
                  color: party.color,
                }}
              >
                {party.seats}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 12 }}>
        {winners.length === 0 ? (
          <AppText
            style={{
              fontFamily: "Manrope_500Medium",
              color: colors.mutedForeground,
            }}
          >
            No positions yet for {selectedParty}.
          </AppText>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 }}>
            {winners.map((row) => (
              <View
                key={row.candidate.id}
                style={{ width: "50%", paddingHorizontal: 6, marginBottom: 18 }}
              >
                <Pressable
                  onPress={() => router.push(`/candidates/${row.candidate.id}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${row.candidate.name}, ${row.position}`}
                  style={{ gap: 10 }}
                >
                  <CandidatePhoto
                    name={row.candidate.name}
                    photo={row.candidate.photo}
                    fallback="box"
                    recyclingKey={row.candidate.id}
                    contentPosition="top"
                    style={{
                      width: "100%",
                      aspectRatio: 4 / 5,
                      borderRadius: 14,
                      backgroundColor: "#F3F5F8",
                    }}
                  />
                  <View style={{ gap: 3, paddingHorizontal: 2 }}>
                    <AppText
                      numberOfLines={2}
                      style={{
                        fontFamily: "Manrope_800ExtraBold",
                        fontSize: 15,
                        lineHeight: 18,
                        letterSpacing: 0.3,
                        textTransform: "uppercase",
                        color: colors.foreground,
                      }}
                    >
                      {row.candidate.name}
                    </AppText>
                    <AppText
                      numberOfLines={2}
                      style={{
                        fontFamily: "Manrope_500Medium",
                        fontSize: 12,
                        lineHeight: 16,
                        color: colors.mutedForeground,
                      }}
                    >
                      {row.position}
                    </AppText>
                    <AppText
                      style={{
                        fontFamily: "Manrope_700Bold",
                        fontSize: 13,
                        color: activeColor,
                      }}
                    >
                      {row.candidate.unopposed
                        ? "Unopp"
                        : row.votes.toLocaleString()}
                    </AppText>
                  </View>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    </FadeInOnly>
  );
}

function RaceBarsView({
  visiblePositions,
  candidates,
  displayProgress,
  colors,
  animKey,
}: {
  visiblePositions: string[];
  candidates: Candidate[];
  displayProgress: number;
  colors: ReturnType<typeof useThemeColors>["colors"];
  animKey: string;
}) {
  return (
    <>
      {visiblePositions.map((position, posIndex) => {
        const positionCandidates = candidates
          .filter((c) => positionsMatch(c.position, position))
          .sort((a, b) => b.votes - a.votes);
        const totalVotes = positionCandidates.reduce(
          (sum, c) => sum + c.votes,
          0,
        );

        return (
          <FadeInOnly
            key={`${animKey}-${position}`}
            delayMs={posIndex * 35}
            durationMs={420}
            style={{
              borderRadius: 12,
              borderWidth: 1,
              padding: 16,
              backgroundColor: colors.card,
              borderColor: colors.border,
            }}
          >
            <AppText
              className="mb-3 text-lg"
              style={{
                fontFamily: "Manrope_700Bold",
                color: colors.foreground,
              }}
            >
              {position}
            </AppText>
            <View style={{ gap: 10 }}>
              {positionCandidates.length === 0 ? (
                <AppText
                  style={{
                    fontFamily: "Manrope_500Medium",
                    color: colors.mutedForeground,
                  }}
                >
                  No candidates for this faculty
                </AppText>
              ) : (
                positionCandidates.map((candidate, i) => {
                  const barColor = getCandidateBarColor(
                    candidate,
                    positionCandidates,
                  );

                  if (candidate.unopposed) {
                    return (
                      <View key={candidate.id} style={{ gap: 6 }}>
                        <AppText
                          numberOfLines={1}
                          className="text-base"
                          style={{
                            fontFamily: "Manrope_700Bold",
                            color: colors.foreground,
                            paddingLeft: 44,
                          }}
                        >
                          {candidate.name}
                        </AppText>
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 10,
                          }}
                        >
                          <CandidatePhoto
                            name={candidate.name}
                            photo={candidate.photo}
                            fallback="circle"
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: 17,
                              borderWidth: 2,
                              borderColor: barColor,
                            }}
                          />
                          <View
                            style={{
                              flex: 1,
                              height: 32,
                              borderRadius: 6,
                              backgroundColor: `${barColor}18`,
                              borderWidth: StyleSheet.hairlineWidth,
                              borderColor: `${barColor}55`,
                              paddingHorizontal: 10,
                              justifyContent: "center",
                              alignItems: "flex-end",
                            }}
                          >
                            <AppText
                              className="text-sm leading-none"
                              style={{
                                fontFamily: "Manrope_700Bold",
                                color: barColor,
                                letterSpacing: 0.3,
                              }}
                            >
                              Unopp
                            </AppText>
                          </View>
                        </View>
                      </View>
                    );
                  }

                  // Fill matches the % label (share of total), not "leader = full bar".
                  const finalFillWidth =
                    totalVotes > 0
                      ? (candidate.votes / totalVotes) * 100
                      : 0;
                  const animatedVotes = Math.round(
                    candidate.votes * displayProgress,
                  );
                  const pct =
                    totalVotes > 0
                      ? ((candidate.votes / totalVotes) * 100).toFixed(2)
                      : "0.00";
                  const label = `${animatedVotes.toLocaleString()}(${pct}%)`;
                  const barDelay = i * 60 + posIndex * 40;

                  return (
                    <View key={candidate.id} style={{ gap: 6 }}>
                      <AppText
                        numberOfLines={1}
                        className="text-base"
                        style={{
                          fontFamily: "Manrope_700Bold",
                          color: colors.foreground,
                          paddingLeft: 44,
                        }}
                      >
                        {candidate.name}
                      </AppText>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <CandidatePhoto
                          name={candidate.name}
                          photo={candidate.photo}
                          fallback="circle"
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            borderWidth: 2,
                            borderColor: barColor,
                          }}
                        />
                        <View
                          style={{
                            position: "relative",
                            flex: 1,
                            height: 32,
                            justifyContent: "center",
                          }}
                        >
                          <View
                            style={{
                              height: 32,
                              width: "100%",
                              overflow: "hidden",
                              borderRadius: 4,
                            }}
                          >
                            <AnimatedFillBar
                              pct={finalFillWidth}
                              delayMs={barDelay}
                              color={barColor}
                              height={32}
                              animKey={animKey}
                            />
                          </View>
                          <View
                            pointerEvents="none"
                            style={{
                              position: "absolute",
                              left: 0,
                              right: 0,
                              top: 0,
                              bottom: 0,
                              paddingHorizontal: 10,
                              justifyContent: "center",
                              alignItems: "flex-end",
                            }}
                          >
                            <AppText
                              className="text-sm leading-none"
                              style={{
                                fontFamily: "Manrope_700Bold",
                                color: barColor,
                              }}
                            >
                              {label}
                            </AppText>
                          </View>
                        </View>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
            <AppText
              className="mt-3 text-base"
              style={{
                fontFamily: "Manrope_500Medium",
                color: colors.mutedForeground,
              }}
            >
              {positionCandidates.every((c) => c.unopposed)
                ? "Unopp"
                : `Recorded total ${totalVotes.toLocaleString()}`}
            </AppText>
          </FadeInOnly>
        );
      })}
    </>
  );
}

const COMPARE_PHOTO = 28;
const COMPARE_BAR_H = 20;

function CompareCampRow({
  pct,
  delayMs,
  color,
  animKey,
  votesLabel,
  candidate,
  colors,
}: {
  pct: number;
  delayMs: number;
  color: string;
  animKey: string;
  votesLabel: string;
  candidate: Candidate | null;
  colors: ReturnType<typeof useThemeColors>["colors"];
}) {
  const tip = Math.max(0, Math.min(100, pct)) / 100;
  const progress = useSharedValue(0);
  const trackW = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(progress);
    progress.value = 0;
    const frame = requestAnimationFrame(() => {
      progress.value = withDelay(
        delayMs,
        withTiming(tip, {
          duration: BAR_FILL_MS,
          easing: BAR_WIDTH_EASE,
        }),
      );
    });
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimation(progress);
    };
  }, [animKey, delayMs, progress, tip]);

  // Pixel width from the left — avoids scaleX origin bugs that invert perceived length.
  const fillStyle = useAnimatedStyle(() => ({
    width: trackW.value > 0 ? trackW.value * progress.value : 0,
  }));

  // Photo rides the fill tip (right edge of avatar = tip), clamped inside the track.
  const photoStyle = useAnimatedStyle(() => {
    const w = trackW.value;
    if (w <= 0) return { opacity: 0, transform: [{ translateX: 0 }] };
    const tipX = w * progress.value;
    const left = Math.min(Math.max(tipX - COMPARE_PHOTO, 0), w - COMPARE_PHOTO);
    return { opacity: 1, transform: [{ translateX: left }] };
  });

  return (
    <View className="flex-row items-center" style={{ gap: 12 }}>
      <View
        className="relative flex-1"
        style={{ height: COMPARE_PHOTO }}
        onLayout={(e) => {
          trackW.value = e.nativeEvent.layout.width;
        }}
      >
        {/* Fill only — no muted / rounded track behind the bar. */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: (COMPARE_PHOTO - COMPARE_BAR_H) / 2,
            height: COMPARE_BAR_H,
          }}
        >
          <Animated.View
            style={[
              fillStyle,
              {
                height: "100%",
                borderRadius: 4,
                overflow: "hidden",
              },
            ]}
          >
            <LinearGradient
              colors={getCandidateBarFadeColors(color)}
              locations={BAR_FADE_LOCATIONS}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{ height: "100%", width: "100%" }}
            />
          </Animated.View>
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              left: 0,
              top: 0,
              width: COMPARE_PHOTO,
              height: COMPARE_PHOTO,
              borderRadius: COMPARE_PHOTO / 2,
              borderWidth: 2,
              borderColor: color,
              overflow: "hidden",
              backgroundColor: colors.card,
              zIndex: 2,
            },
            photoStyle,
          ]}
        >
          {candidate ? (
            <CandidatePhoto
              name={candidate.name}
              photo={candidate.photo}
              fallback="circle"
              style={{
                width: "100%",
                height: "100%",
                borderRadius: COMPARE_PHOTO / 2 - 2,
              }}
            />
          ) : (
            <View style={{ flex: 1, backgroundColor: color }} />
          )}
        </Animated.View>
      </View>
      <AppText
        className="text-right text-xs"
        style={{
          fontFamily: "Manrope_700Bold",
          color: colors.foreground,
          minWidth: 48,
        }}
      >
        {votesLabel}
      </AppText>
    </View>
  );
}

function CompareView({
  compareData,
  campPair,
  campFaces,
  displayProgress,
  colors,
  animKey,
}: {
  compareData: {
    position: string;
    fullPosition: string;
    leftVotes: number;
    rightVotes: number;
    leftCandidate: Candidate | null;
    rightCandidate: Candidate | null;
  }[];
  campPair: {
    left: string;
    right: string;
    leftColor: string;
    rightColor: string;
  };
  campFaces: {
    left: Candidate | null;
    right: Candidate | null;
  };
  displayProgress: number;
  colors: ReturnType<typeof useThemeColors>["colors"];
  animKey: string;
}) {
  return (
    <FadeInOnly
      key={animKey}
      delayMs={40}
      durationMs={420}
      style={{
        borderRadius: 12,
        borderWidth: 1,
        padding: 16,
        backgroundColor: colors.card,
        borderColor: colors.border,
        gap: 14,
      }}
    >
      <View style={{ gap: 8 }}>
        <AppText
          numberOfLines={1}
          className="text-lg"
          style={{
            fontFamily: "Manrope_700Bold",
            color: colors.foreground,
          }}
        >
          {campPair.left} vs {campPair.right}
        </AppText>
        <View className="flex-row flex-wrap items-center gap-3">
          <View className="flex-row items-center gap-2">
            <CandidatePhoto
              name={campFaces.left?.name || campPair.left}
              photo={campFaces.left?.photo}
              fallback="circle"
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                borderWidth: 2,
                borderColor: campPair.leftColor,
              }}
            />
            <AppText
              className="text-xs"
              style={{
                fontFamily: "Manrope_700Bold",
                color: colors.foreground,
              }}
            >
              {campPair.left}
            </AppText>
          </View>
          <View className="flex-row items-center gap-2">
            <CandidatePhoto
              name={campFaces.right?.name || campPair.right}
              photo={campFaces.right?.photo}
              fallback="circle"
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                borderWidth: 2,
                borderColor: campPair.rightColor,
              }}
            />
            <AppText
              className="text-xs"
              style={{
                fontFamily: "Manrope_700Bold",
                color: colors.foreground,
              }}
            >
              {campPair.right}
            </AppText>
          </View>
        </View>
      </View>

      {compareData.length === 0 ? (
        <AppText
          style={{
            fontFamily: "Manrope_500Medium",
            color: colors.mutedForeground,
          }}
        >
          No camp data for this filter
        </AppText>
      ) : (
        <View style={{ gap: 14 }}>
          {compareData.map((row, i) => {
            // Scale within this race so the leader is full-width and lengths match votes.
            const rowMax = Math.max(1, row.leftVotes, row.rightVotes);
            const leftPct = (row.leftVotes / rowMax) * 100;
            const rightPct = (row.rightVotes / rowMax) * 100;
            const leftShown = Math.round(row.leftVotes * displayProgress);
            const rightShown = Math.round(row.rightVotes * displayProgress);

            return (
              <View key={row.fullPosition} style={{ gap: 8 }}>
                <AppText
                  numberOfLines={1}
                  className="text-sm"
                  style={{
                    fontFamily: "Manrope_700Bold",
                    color: colors.foreground,
                  }}
                >
                  {row.position}
                </AppText>
                <View style={{ gap: 8 }}>
                  <CompareCampRow
                    pct={leftPct}
                    delayMs={40 + i * 30}
                    color={campPair.leftColor}
                    animKey={animKey}
                    votesLabel={leftShown.toLocaleString()}
                    candidate={row.leftCandidate}
                    colors={colors}
                  />
                  <CompareCampRow
                    pct={rightPct}
                    delayMs={100 + i * 30}
                    color={campPair.rightColor}
                    animKey={animKey}
                    votesLabel={rightShown.toLocaleString()}
                    candidate={row.rightCandidate}
                    colors={colors}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </FadeInOnly>
  );
}

function DonutView({
  donutData,
  title,
  colors,
  animKey,
}: {
  donutData: {
    id: string;
    name: string;
    fullName: string;
    votes: number;
    fill: string;
    party: string;
    photo?: string | number | { uri?: string } | null;
  }[];
  title: string;
  colors: ReturnType<typeof useThemeColors>["colors"];
  animKey: string;
}) {
  const size = 248;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 108;
  const innerR = 66;
  const labelR = (innerR + outerR) / 2;
  const total = donutData.reduce((sum, d) => sum + d.votes, 0);
  // Own grow timeline so we never mount already at 100% (parent progress can).
  const [grow, setGrow] = useState(0);

  useEffect(() => {
    setGrow(0);
    const duration = 1300;
    const begin = 60;
    const startedAt = Date.now() + begin;
    let frame = 0;

    const tick = () => {
      const now = Date.now();
      if (now < startedAt) {
        frame = requestAnimationFrame(tick);
        return;
      }
      const linear = Math.min((now - startedAt) / duration, 1);
      // ease-out cubic, same family as admin pie animationEasing
      setGrow(1 - Math.pow(1 - linear, 3));
      if (linear < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [animKey, total, donutData.length]);

  // Recharts-style: keep final start angles, grow each slice's end outward.
  let cumulative = 0;
  const slices =
    total <= 0
      ? []
      : donutData.map((entry) => {
          const fullSweep = (entry.votes / total) * 360;
          const start = cumulative;
          cumulative += fullSweep;
          const end = start + fullSweep * grow;
          const mid = start + fullSweep / 2;
          const labelPos = polar(cx, cy, labelR, mid);
          const pct = (entry.votes / total) * 100;
          return {
            ...entry,
            path: donutSlicePath(cx, cy, innerR, outerR, start, end),
            labelX: labelPos.x,
            labelY: labelPos.y,
            pct,
            fullSweep,
          };
        });
  const showSliceLabels = grow > 0.88;

  return (
    <FadeInOnly
      key={`donut-card-${animKey}`}
      delayMs={40}
      durationMs={420}
      style={{
        borderRadius: 12,
        borderWidth: 1,
        padding: 16,
        backgroundColor: colors.card,
        borderColor: colors.border,
        gap: 14,
      }}
    >
      <View>
        <AppText
          className="text-lg"
          style={{
            fontFamily: "Manrope_700Bold",
            color: colors.foreground,
          }}
        >
          {title}
        </AppText>
        <AppText
          className="mt-0.5 text-xs"
          style={{
            fontFamily: "Manrope_500Medium",
            color: colors.mutedForeground,
          }}
        >
          Vote share for this filter
        </AppText>
      </View>

      {donutData.length === 0 || total <= 0 ? (
        <AppText
          style={{
            fontFamily: "Manrope_500Medium",
            color: colors.mutedForeground,
          }}
        >
          No votes to chart yet
        </AppText>
      ) : (
        <>
          <View className="items-center py-2">
            <View style={{ width: size, height: size }}>
              {/* Remount svg as grow steps so web Path `d` updates reliably */}
              <Svg
                key={`donut-svg-${Math.round(grow * 48)}`}
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
              >
                {slices.map((slice) =>
                  slice.path ? (
                    <Path
                      key={`${slice.id}-${slice.path}`}
                      d={slice.path}
                      fill={slice.fill}
                      stroke={colors.card}
                      strokeWidth={2}
                    />
                  ) : null,
                )}
                {showSliceLabels
                  ? slices.map((slice) =>
                      slice.fullSweep >= 22 ? (
                        <SvgText
                          key={`pct-${slice.id}`}
                          x={slice.labelX}
                          y={slice.labelY}
                          fill="#ffffff"
                          stroke="rgba(15, 23, 42, 0.35)"
                          strokeWidth={2.5}
                          fontSize={13}
                          fontWeight="700"
                          textAnchor="middle"
                          alignmentBaseline="middle"
                        >
                          {slice.pct.toFixed(1)}%
                        </SvgText>
                      ) : null,
                    )
                  : null}
              </Svg>
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: size,
                  height: size,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <AppText
                  style={{
                    fontFamily: "Manrope_500Medium",
                    fontSize: 13,
                    letterSpacing: 0.2,
                    color: colors.mutedForeground,
                  }}
                >
                  Total votes
                </AppText>
                <AppText
                  style={{
                    fontFamily: "Manrope_700Bold",
                    fontSize: 28,
                    lineHeight: 34,
                    letterSpacing: -0.3,
                    color: "#64748B",
                    marginTop: 2,
                  }}
                >
                  {Math.round(total * grow).toLocaleString()}
                </AppText>
              </View>
            </View>
          </View>

          <View style={{ gap: 8 }}>
            {donutData.map((entry, i) => {
              const pct =
                total > 0
                  ? Math.round((entry.votes / total) * 1000) / 10
                  : 0;
              return (
                <FadeInOnly
                  key={`${animKey}-legend-${entry.id}`}
                  delayMs={40 + i * 35}
                  durationMs={280}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 10,
                    backgroundColor: `${colors.muted}66`,
                  }}
                >
                  <View className="min-w-0 flex-1 flex-row items-center gap-2.5">
                    <CandidatePhoto
                      name={entry.fullName}
                      photo={entry.photo}
                      fallback="circle"
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        borderWidth: 2,
                        borderColor: entry.fill,
                      }}
                    />
                    <View className="min-w-0 flex-1">
                      <AppText
                        numberOfLines={1}
                        className="text-sm"
                        style={{
                          fontFamily: "Manrope_700Bold",
                          color: colors.foreground,
                        }}
                      >
                        {entry.fullName}
                      </AppText>
                      <AppText
                        numberOfLines={1}
                        className="text-[11px]"
                        style={{
                          fontFamily: "Manrope_500Medium",
                          color: colors.mutedForeground,
                        }}
                      >
                        {entry.party}
                      </AppText>
                    </View>
                  </View>
                  <AppText
                    className="shrink-0 text-sm"
                    style={{
                      fontFamily: "Manrope_700Bold",
                      color: colors.foreground,
                    }}
                  >
                    {pct}%
                  </AppText>
                </FadeInOnly>
              );
            })}
          </View>
        </>
      )}
    </FadeInOnly>
  );
}

export default function ResultsScreen() {
  const {
    data: {
      candidates,
      positions,
      pollingStations: adminPollingStations,
      approvedStationVoteTotalsByName,
      resultsVisibility,
      resultsPublishedAt,
      officialResultsScope,
      electionYear,
      electionType,
    },
    selectedYear,
    source,
    awaitingElection,
    error: loadError,
    refresh,
  } = usePublicAppData();
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const { refreshControl } = usePullToRefresh(refresh);
  const [selectedPosition, setSelectedPosition] = useState("all");
  const [selectedStation, setSelectedStation] = useState("all");
  const [chartView, setChartView] = useState<ChartView>("bars");
  const [selectedSeatsParty, setSelectedSeatsParty] = useState<string | null>(
    null,
  );
  const [displayProgress, setDisplayProgress] = useState(0);
  const [animTick, setAnimTick] = useState(0);

  const showUtgsuFacultyFilter = isUtgsuUnion(electionType);
  const showItcaProgramFilter =
    (electionType || "").trim().toUpperCase() === "ITCA";
  const showStationFilter = showUtgsuFacultyFilter || showItcaProgramFilter;

  useEffect(() => {
    setSelectedPosition("all");
    setSelectedStation("all");
  }, [selectedYear, electionType]);

  useEffect(() => {
    if (!showStationFilter && selectedStation !== "all") {
      setSelectedStation("all");
      return;
    }
    // Drop stale values when switching between campus / program option sets.
    if (
      showUtgsuFacultyFilter &&
      selectedStation !== "all" &&
      !UTGSU_STATION_FILTER_OPTIONS.some((s) => s.code === selectedStation)
    ) {
      setSelectedStation("all");
      return;
    }
    if (
      showItcaProgramFilter &&
      selectedStation !== "all" &&
      !ITCA_PROGRAMS.some((p) => p.code === selectedStation) &&
      !Object.keys(approvedStationVoteTotalsByName ?? {}).some(
        (name) => name.toUpperCase() === selectedStation.toUpperCase(),
      ) &&
      !adminPollingStations.some(
        (station) =>
          station.name.toUpperCase() === selectedStation.toUpperCase(),
      )
    ) {
      setSelectedStation("all");
    }
  }, [
    adminPollingStations,
    approvedStationVoteTotalsByName,
    selectedStation,
    showStationFilter,
    showUtgsuFacultyFilter,
    showItcaProgramFilter,
  ]);

  // Restart when the Results tab is focused (tabs stay mounted) and when
  // filters / chart type change while focused.
  useFocusEffect(
    useCallback(() => {
      setDisplayProgress(0);
      setAnimTick((n) => n + 1);

      // Same ease-out window as the admin race bars.
      const duration = 1100;
      const start = Date.now();
      let frame = 0;

      const tick = () => {
        const linear = Math.min((Date.now() - start) / duration, 1);
        setDisplayProgress(1 - Math.pow(1 - linear, 3));
        if (linear < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(frame);
      };
    }, [selectedPosition, selectedStation, selectedYear, chartView]),
  );

  useFocusEffect(
    useCallback(() => {
      void usePublicStore.getState().refreshLive();
    }, []),
  );

  const animKey = `${selectedYear}-${selectedPosition}-${selectedStation}-${chartView}-${animTick}`;

  // UTGSU: campus stations. ITCA: academic programs. Else: faculty labels.
  const pollingStationOptions = useMemo(() => {
    if (showUtgsuFacultyFilter) {
      return [
        { value: "all", label: "All Faculties" },
        ...UTGSU_STATION_FILTER_OPTIONS.map((station) => ({
          value: station.code,
          label: station.label,
        })),
      ];
    }

    if (showItcaProgramFilter) {
      const programCodes = new Set(
        ITCA_PROGRAMS.map((program) => program.code.toUpperCase()),
      );
      // Legacy ballots may sit on a union-named station ("ITCA") from before
      // the program picker — surface them so Results can show those votes.
      const extras = [
        ...adminPollingStations.map((station) => station.name),
        ...Object.keys(approvedStationVoteTotalsByName ?? {}),
      ]
        .map((name) => name.trim())
        .filter(Boolean)
        .filter((name, index, all) => {
          const upper = name.toUpperCase();
          if (programCodes.has(upper)) return false;
          return all.findIndex((n) => n.toUpperCase() === upper) === index;
        })
        .map((name) => ({
          value: name,
          label:
            name.toUpperCase() === "ITCA" ? "Unspecified program" : name,
        }));

      return [
        { value: "all", label: "All Programs" },
        ...ITCA_PROGRAMS.map((program) => ({
          value: program.code,
          label: program.label,
        })),
        ...extras,
      ];
    }

    const stationLabels =
      adminPollingStations.length > 0
        ? adminPollingStations.map((station) => station.name)
        : candidates.map((candidate) => candidate.faculty);

    const uniqueStationLabels = Array.from(
      new Set(stationLabels.filter(Boolean)),
    );

    return [
      { value: "all", label: "All Faculties" },
      ...uniqueStationLabels.map((label) => ({ value: label, label })),
    ];
  }, [
    adminPollingStations,
    approvedStationVoteTotalsByName,
    candidates,
    showUtgsuFacultyFilter,
    showItcaProgramFilter,
  ]);

  const orderedPositions = useMemo(
    () =>
      [...positions].sort((a, b) => getPositionRank(a) - getPositionRank(b)),
    [positions],
  );

  const allStationsLabel = showItcaProgramFilter
    ? "All Programs"
    : "All Faculties";

  const selectedStationConfig = showStationFilter
    ? (pollingStationOptions.find(
        (station) => station.value === selectedStation,
      ) ?? { value: "all", label: allStationsLabel })
    : { value: "all", label: allStationsLabel };

  // Keep every candidate; when a station/program is selected, show only
  // votes cast at that virtual polling station.
  const filteredCandidates = useMemo(() => {
    const filter = selectedStationConfig.value;
    if (filter === "all") return candidates;
    if (showStationFilter) {
      return candidates.map((candidate) => ({
        ...candidate,
        votes: votesForStationFilter(candidate, filter),
      }));
    }
    return candidates.filter(
      (candidate) =>
        normalizeLocationName(candidate.faculty) ===
        normalizeLocationName(filter),
    );
  }, [candidates, selectedStationConfig.value, showStationFilter]);

  const visiblePositions =
    selectedPosition === "all"
      ? orderedPositions
      : orderedPositions.filter((position) => position === selectedPosition);

  const campPair = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of filteredCandidates) {
      const party = (c.party || "").trim();
      if (!party || party === "Independent") continue;
      counts.set(party, (counts.get(party) || 0) + c.votes);
    }
    const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const union = (electionType || "").trim().toUpperCase();
    const preferred =
      union === "UTGSU"
        ? ([["Alliance", "Coalition"]] as const)
        : union === "ITCA"
          ? ([["Team Dynamic", "Innovation and Excellence"]] as const)
          : union === "ECOMANSA"
            ? ([
                ["Team Competences", "Team Salvation"],
                ["Team Red", "Team Blue"],
              ] as const)
            : ([["Team Red", "Team Blue"]] as const);
    for (const [a, b] of preferred) {
      if (counts.has(a) && counts.has(b)) {
        return {
          left: a,
          right: b,
          leftColor: getPartyColor(a) || TEAM_RED,
          rightColor: getPartyColor(b) || TEAM_BLUE,
        };
      }
    }
    const fallbackLeft =
      union === "UTGSU"
        ? "Alliance"
        : union === "ITCA"
          ? "Team Dynamic"
          : union === "ECOMANSA"
            ? "Team Competences"
            : "Team Red";
    const fallbackRight =
      union === "UTGSU"
        ? "Coalition"
        : union === "ITCA"
          ? "Innovation and Excellence"
          : union === "ECOMANSA"
            ? "Team Salvation"
            : "Team Blue";
    const left = ranked[0]?.[0] || fallbackLeft;
    const right = ranked[1]?.[0] || fallbackRight;
    return {
      left,
      right,
      leftColor: getPartyColor(left) || TEAM_RED,
      rightColor: getPartyColor(right) || TEAM_BLUE,
    };
  }, [electionType, filteredCandidates]);

  const compareData = useMemo(() => {
    return orderedPositions
      .filter((p) => selectedPosition === "all" || p === selectedPosition)
      .map((position) => {
        const peers = filteredCandidates.filter((c) =>
          positionsMatch(c.position, position),
        );
        const leftCand =
          [...peers]
            .filter((c) => c.party === campPair.left)
            .sort((a, b) => b.votes - a.votes)[0] ?? null;
        const rightCand =
          [...peers]
            .filter((c) => c.party === campPair.right)
            .sort((a, b) => b.votes - a.votes)[0] ?? null;
        const leftVotes = peers
          .filter((c) => c.party === campPair.left)
          .reduce((s, c) => s + c.votes, 0);
        const rightVotes = peers
          .filter((c) => c.party === campPair.right)
          .reduce((s, c) => s + c.votes, 0);
        return {
          position: shortPosition(position),
          fullPosition: position,
          leftVotes,
          rightVotes,
          leftCandidate: leftCand,
          rightCandidate: rightCand,
        };
      });
  }, [
    campPair.left,
    campPair.right,
    filteredCandidates,
    orderedPositions,
    selectedPosition,
  ]);

  const donutSections = useMemo(() => {
    const positions =
      selectedPosition === "all"
        ? orderedPositions
        : orderedPositions.filter((position) => position === selectedPosition);
    return positions
      .map((position) => {
        const peers = filteredCandidates
          .filter((c) => positionsMatch(c.position, position))
          .sort((a, b) => b.votes - a.votes);
        return {
          position,
          title:
            selectedPosition === "all" ? position : `${position} share`,
          data: peers.map((c) => ({
            id: c.id,
            name: shortName(c.name),
            fullName: c.name,
            votes: c.votes,
            fill: getCandidateBarColor(c, peers),
            party: c.party || "Independent",
            photo: c.photo || null,
          })),
        };
      })
      .filter((section) => section.data.length > 0);
  }, [filteredCandidates, orderedPositions, selectedPosition]);

  const campFaces = useMemo(() => {
    const presidents = filteredCandidates.filter((c) =>
      positionsMatch(c.position, "President"),
    );
    const pool = presidents.length ? presidents : filteredCandidates;
    const left =
      [...pool]
        .filter((c) => c.party === campPair.left)
        .sort((a, b) => b.votes - a.votes)[0] ?? null;
    const right =
      [...pool]
        .filter((c) => c.party === campPair.right)
        .sort((a, b) => b.votes - a.votes)[0] ?? null;
    return { left, right };
  }, [campPair.left, campPair.right, filteredCandidates]);

  const resultsMode = resultsVisibility ?? (resultsPublishedAt ? "official" : "withheld");
  const showResults = !awaitingElection && resultsMode !== "withheld";
  const isPartialRelease = officialResultsScope &&
    officialResultsScope.publishedStations < officialResultsScope.totalStations;
  const resultsTitle = resultsMode === "live"
    ? "Live Results"
    : resultsMode === "unofficial" ? "Unofficial Results" : `${electionYear ?? selectedYear} Results`;

  const seatsStanding = useMemo(
    () => computeSeatsStanding(candidates),
    [candidates],
  );

  const showSeatsView =
    chartView === "seats" &&
    seatsStanding.contested > 0 &&
    Boolean(campPair.left) &&
    Boolean(campPair.right) &&
    campPair.left !== campPair.right;

  const activeSeatsParty =
    selectedSeatsParty === campPair.left ||
    selectedSeatsParty === campPair.right
      ? selectedSeatsParty
      : campPair.left;

  const seatsLabel = resultsMode === "official" && !isPartialRelease ? "Positions won" : "Positions leading";

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: navClearance }}
        refreshControl={refreshControl}
      >
        <ContentShell>
          <PageHeader
            title={resultsTitle}
            right={showResults ? (
              <ChartViewToggle value={chartView} onChange={setChartView} />
            ) : undefined}
          />

          <OfflineBanner
            showingCachedResults={source === "cache"}
            loadError={loadError}
            onRetry={() => void refresh()}
          />

          <View className="gap-5 px-4 pb-4 pt-1">
            {awaitingElection ? (
              <AppText
                style={{
                  fontFamily: "Manrope_500Medium",
                  color: colors.mutedForeground,
                  paddingVertical: 24,
                }}
              >
                Loading results…
              </AppText>
            ) : null}
            {!awaitingElection && resultsMode === "withheld" ? (
              <AppText className="py-4 text-base" style={{ color: colors.mutedForeground }}>
                Vote counts will appear when official results are published.
              </AppText>
            ) : null}
            {showResults && resultsMode === "live" ? (
              <AppText className="text-sm" style={{ color: colors.mutedForeground }}>
                Unofficial vote counts
              </AppText>
            ) : null}
            {showResults && resultsMode === "official" && officialResultsScope && isPartialRelease ? (
              <AppText className="text-sm" style={{ color: colors.mutedForeground }}>
                Official results from {officialResultsScope.publishedStations} of {officialResultsScope.totalStations} polling stations.
              </AppText>
            ) : null}
            {showResults && chartView !== "seats" ? (
              <View style={{ gap: 8 }}>
                <SelectField
                  large
                  value={selectedPosition}
                  onChange={setSelectedPosition}
                  options={[
                    { value: "all", label: "All Positions" },
                    ...orderedPositions.map((position) => ({
                      value: position,
                      label: position,
                    })),
                  ]}
                />
                {showStationFilter ? (
                  <SelectField
                    large
                    value={selectedStation}
                    onChange={setSelectedStation}
                    options={pollingStationOptions}
                  />
                ) : null}
              </View>
            ) : null}

            {showResults && chartView === "bars" ? (
              <RaceBarsView
                visiblePositions={visiblePositions}
                candidates={filteredCandidates}
                displayProgress={displayProgress}
                colors={colors}
                animKey={animKey}
              />
            ) : null}

            {showResults && chartView === "compare" ? (
              <CompareView
                compareData={compareData}
                campPair={campPair}
                campFaces={campFaces}
                displayProgress={displayProgress}
                colors={colors}
                animKey={animKey}
              />
            ) : null}

            {showResults && chartView === "donut"
              ? donutSections.map((section) => (
                  <DonutView
                    key={`${animKey}-${section.position}`}
                    donutData={section.data}
                    title={section.title}
                    colors={colors}
                    animKey={`${animKey}-${section.position}`}
                  />
                ))
              : null}

            {showResults && chartView === "seats" ? (
              showSeatsView ? (
                <SeatsView
                  label={seatsLabel}
                  standing={seatsStanding}
                  campPair={campPair}
                  campFaces={campFaces}
                  selectedParty={activeSeatsParty}
                  onSelectParty={setSelectedSeatsParty}
                  colors={colors}
                  animKey={`${animKey}-seats-${activeSeatsParty}`}
                />
              ) : (
                <AppText
                  style={{
                    fontFamily: "Manrope_500Medium",
                    color: colors.mutedForeground,
                  }}
                >
                  Position standings will appear once parties are contesting races.
                </AppText>
              )
            ) : null}
          </View>
        </ContentShell>
      </ScrollView>
    </View>
  );
}
