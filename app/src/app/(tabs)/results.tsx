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
import { useFocusEffect } from "expo-router";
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
import Svg, { Path } from "react-native-svg";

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
import { getPositionRank, positionsMatch } from "@/lib/positions";
import {
  computeSeatsStanding,
  winnersForParty,
  type SeatsStanding,
} from "@/lib/seatsStanding";

type ChartView = "bars" | "compare" | "donut" | "seats";

/** Matches admin race-bar width easing: cubic-bezier(0.16, 1, 0.3, 1). */
const BAR_WIDTH_EASE = Easing.bezier(0.16, 1, 0.3, 1);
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

function shortPosition(position: string) {
  return position
    .replace(" Minister", "")
    .replace("Information & Communications", "Info & Comms")
    .replace("Agriculture & Environment", "Agri & Env")
    .replace("Education & Research", "Edu & Research")
    .replace("Welfare & Culture", "Welfare")
    .replace("Technical & Logistics", "Tech & Logistics")
    .replace("Gender & Health", "Gender");
}

function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length <= 2) return name;
  return `${parts[0]} ${parts[parts.length - 1]}`;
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
  const { colors } = useThemeColors();

  return (
    <View
      className="flex-row items-center gap-0.5 rounded-2xl p-1"
      style={{ backgroundColor: colors.muted }}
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
              backgroundColor: active ? colors.primary : "transparent",
            }}
          >
            <Icon
              size={16}
              strokeWidth={2.25}
              color={active ? "#ffffff" : colors.mutedForeground}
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
 * Admin bar grow: scaleX 0→1 from the left (stable on web; no % width flicker).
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
    // Defer one frame so tab focus / layout width is ready before scaleX runs.
    const frame = requestAnimationFrame(() => {
      progress.value = withDelay(
        delayMs,
        withTiming(target, {
          duration: 420,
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
    transform: [{ scaleX: progress.value }],
  }));

  return (
    <View
      style={{
        height,
        width: "100%",
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          fillStyle,
          {
            height: "100%",
            width: "100%",
            // Grow from the left edge (web + native).
            transformOrigin: "left center",
          } as ViewStyle,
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
    },
    {
      name: campPair.right,
      seats: standing.byParty[campPair.right] || 0,
      color: campPair.rightColor,
    },
  ];
  const winners = winnersForParty(standing, selectedParty);
  const activeColor =
    parties.find((p) => p.name === selectedParty)?.color || colors.primary;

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
            fontFamily: "PlusJakartaSans_700Bold",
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
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: active ? 0 : 2,
                  borderColor: colors.border,
                  backgroundColor: active ? party.color : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {active ? (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: "#ffffff",
                    }}
                  />
                ) : null}
              </View>
              <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                <AppText
                  numberOfLines={1}
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 15,
                    color: colors.foreground,
                  }}
                >
                  {party.name}
                </AppText>
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
                    fontSize: 12,
                    color: colors.mutedForeground,
                  }}
                >
                  {party.seats} position{party.seats === 1 ? "" : "s"}
                </AppText>
              </View>
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_800ExtraBold",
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

      <View
        style={{
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: colors.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <AppText
            className="text-sm"
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              color: colors.foreground,
            }}
          >
            {selectedParty} winners
          </AppText>
          <AppText
            className="text-xs"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: activeColor,
            }}
          >
            {winners.length} position{winners.length === 1 ? "" : "s"}
          </AppText>
        </View>

        {winners.length === 0 ? (
          <View style={{ padding: 16 }}>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_500Medium",
                color: colors.mutedForeground,
              }}
            >
              No positions yet for {selectedParty}.
            </AppText>
          </View>
        ) : (
          winners.map((row, index) => (
            <View key={row.candidate.id}>
              {index > 0 ? (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: colors.border,
                    marginLeft: 70,
                  }}
                />
              ) : null}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                }}
              >
                <CandidatePhoto
                  name={row.candidate.name}
                  photo={row.candidate.photo}
                  fallback="box"
                  style={{ width: 44, height: 44, borderRadius: 10 }}
                />
                <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                  <AppText
                    numberOfLines={1}
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 15,
                      color: colors.foreground,
                    }}
                  >
                    {row.candidate.name}
                  </AppText>
                  <AppText
                    numberOfLines={1}
                    style={{
                      fontFamily: "PlusJakartaSans_500Medium",
                      fontSize: 12,
                      color: colors.mutedForeground,
                    }}
                  >
                    {row.position}
                  </AppText>
                </View>
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 13,
                    color: activeColor,
                  }}
                >
                  {row.candidate.unopposed
                    ? "Unopposed"
                    : row.votes.toLocaleString()}
                </AppText>
              </View>
            </View>
          ))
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
                fontFamily: "PlusJakartaSans_700Bold",
                color: colors.foreground,
              }}
            >
              {position}
            </AppText>
            <View style={{ gap: 10 }}>
              {positionCandidates.length === 0 ? (
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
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
                            fontFamily: "PlusJakartaSans_700Bold",
                            color: colors.foreground,
                          }}
                        >
                          {candidate.name}
                        </AppText>
                        <View
                          style={{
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
                              fontFamily: "PlusJakartaSans_700Bold",
                              color: barColor,
                              letterSpacing: 0.3,
                            }}
                          >
                            Unopposed
                          </AppText>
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
                  const animatedTotal = Math.round(
                    totalVotes * displayProgress,
                  );
                  const pct =
                    animatedTotal > 0
                      ? Math.round((animatedVotes / animatedTotal) * 100)
                      : 0;
                  const label = `${animatedVotes.toLocaleString()}(${pct}%)`;
                  const barDelay = i * 35 + posIndex * 20;

                  return (
                    <View key={candidate.id} style={{ gap: 6 }}>
                      <AppText
                        numberOfLines={1}
                        className="text-base"
                        style={{
                          fontFamily: "PlusJakartaSans_700Bold",
                          color: colors.foreground,
                        }}
                      >
                        {candidate.name}
                      </AppText>
                      <View
                        style={{
                          position: "relative",
                          backgroundColor: `${colors.muted}66`,
                          overflow: "hidden",
                        }}
                      >
                        <AnimatedFillBar
                          pct={finalFillWidth}
                          delayMs={barDelay}
                          color={barColor}
                          height={32}
                          animKey={animKey}
                        />
                        {/* Always party color — tip fades to white, so white text is unreadable. */}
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
                              fontFamily: "PlusJakartaSans_700Bold",
                              color: barColor,
                            }}
                          >
                            {label}
                          </AppText>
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
                fontFamily: "PlusJakartaSans_500Medium",
                color: colors.mutedForeground,
              }}
            >
              {positionCandidates.every((c) => c.unopposed)
                ? "Unopposed"
                : `Recorded total ${totalVotes.toLocaleString()}`}
            </AppText>
          </FadeInOnly>
        );
      })}
    </>
  );
}

function CompareView({
  compareData,
  campPair,
  displayProgress,
  colors,
  animKey,
}: {
  compareData: {
    position: string;
    fullPosition: string;
    leftVotes: number;
    rightVotes: number;
  }[];
  campPair: {
    left: string;
    right: string;
    leftColor: string;
    rightColor: string;
  };
  displayProgress: number;
  colors: ReturnType<typeof useThemeColors>["colors"];
  animKey: string;
}) {
  const maxVotes = Math.max(
    1,
    ...compareData.flatMap((row) => [row.leftVotes, row.rightVotes]),
  );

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
            fontFamily: "PlusJakartaSans_700Bold",
            color: colors.foreground,
          }}
        >
          {campPair.left} vs {campPair.right}
        </AppText>
        <View className="flex-row flex-wrap items-center gap-3">
          <View className="flex-row items-center gap-1.5">
            <View
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: campPair.leftColor }}
            />
            <AppText
              className="text-xs"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: colors.foreground,
              }}
            >
              {campPair.left}
            </AppText>
          </View>
          <View className="flex-row items-center gap-1.5">
            <View
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: campPair.rightColor }}
            />
            <AppText
              className="text-xs"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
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
            fontFamily: "PlusJakartaSans_500Medium",
            color: colors.mutedForeground,
          }}
        >
          No camp data for this filter
        </AppText>
      ) : (
        <View style={{ gap: 14 }}>
          {compareData.map((row, i) => {
            const leftPct = (row.leftVotes / maxVotes) * 100;
            const rightPct = (row.rightVotes / maxVotes) * 100;
            const leftShown = Math.round(row.leftVotes * displayProgress);
            const rightShown = Math.round(row.rightVotes * displayProgress);

            return (
              <View key={row.fullPosition} style={{ gap: 8 }}>
                <AppText
                  numberOfLines={1}
                  className="text-sm"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    color: colors.foreground,
                  }}
                >
                  {row.position}
                </AppText>
                <View style={{ gap: 6 }}>
                  <View className="flex-row items-center gap-2">
                    <View
                      className="flex-1 overflow-hidden"
                      style={{ backgroundColor: `${colors.muted}66` }}
                    >
                      <AnimatedFillBar
                        pct={leftPct}
                        delayMs={40 + i * 30}
                        color={campPair.leftColor}
                        height={20}
                        animKey={animKey}
                      />
                    </View>
                    <AppText
                      className="w-10 text-right text-xs"
                      style={{
                        fontFamily: "PlusJakartaSans_700Bold",
                        color: colors.foreground,
                      }}
                    >
                      {leftShown.toLocaleString()}
                    </AppText>
                  </View>
                  <View className="flex-row items-center gap-2">
                    <View
                      className="flex-1 overflow-hidden"
                      style={{ backgroundColor: `${colors.muted}66` }}
                    >
                      <AnimatedFillBar
                        pct={rightPct}
                        delayMs={100 + i * 30}
                        color={campPair.rightColor}
                        height={20}
                        animKey={animKey}
                      />
                    </View>
                    <AppText
                      className="w-10 text-right text-xs"
                      style={{
                        fontFamily: "PlusJakartaSans_700Bold",
                        color: colors.foreground,
                      }}
                    >
                      {rightShown.toLocaleString()}
                    </AppText>
                  </View>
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
  }[];
  title: string;
  colors: ReturnType<typeof useThemeColors>["colors"];
  animKey: string;
}) {
  const size = 220;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 96;
  const innerR = 58;
  const total = donutData.reduce((sum, d) => sum + d.votes, 0);
  // Own grow timeline so we never mount already at 100% (parent progress can).
  const [grow, setGrow] = useState(0);

  useEffect(() => {
    setGrow(0);
    const duration = 520;
    const begin = 40;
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
          return {
            ...entry,
            path: donutSlicePath(cx, cy, innerR, outerR, start, end),
          };
        });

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
            fontFamily: "PlusJakartaSans_700Bold",
            color: colors.foreground,
          }}
        >
          {title}
        </AppText>
        <AppText
          className="mt-0.5 text-xs"
          style={{
            fontFamily: "PlusJakartaSans_500Medium",
            color: colors.mutedForeground,
          }}
        >
          Vote share for this filter
        </AppText>
      </View>

      {donutData.length === 0 || total <= 0 ? (
        <AppText
          style={{
            fontFamily: "PlusJakartaSans_500Medium",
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
                  className="text-xl"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    color: colors.foreground,
                  }}
                >
                  {Math.round(total * grow).toLocaleString()}
                </AppText>
                <AppText
                  className="text-xs"
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
                    color: colors.mutedForeground,
                  }}
                >
                  votes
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
                    <View
                      className="h-3 w-3 shrink-0 rounded-sm"
                      style={{ backgroundColor: entry.fill }}
                    />
                    <View className="min-w-0 flex-1">
                      <AppText
                        numberOfLines={1}
                        className="text-sm"
                        style={{
                          fontFamily: "PlusJakartaSans_700Bold",
                          color: colors.foreground,
                        }}
                      >
                        {entry.fullName}
                      </AppText>
                      <AppText
                        numberOfLines={1}
                        className="text-[11px]"
                        style={{
                          fontFamily: "PlusJakartaSans_500Medium",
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
                      fontFamily: "PlusJakartaSans_700Bold",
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
      status: electionStatus,
      electionYear,
      electionType,
    },
    selectedYear,
    source,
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

      // Labels / bars share this ease-out curve.
      const duration = 520;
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
          : "Team Red";
    const fallbackRight =
      union === "UTGSU"
        ? "Coalition"
        : union === "ITCA"
          ? "Innovation and Excellence"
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
        };
      });
  }, [
    campPair.left,
    campPair.right,
    filteredCandidates,
    orderedPositions,
    selectedPosition,
  ]);

  const chartCandidates = useMemo(() => {
    if (selectedPosition === "all") return filteredCandidates;
    return filteredCandidates.filter((c) =>
      positionsMatch(c.position, selectedPosition),
    );
  }, [filteredCandidates, selectedPosition]);

  const donutData = useMemo(() => {
    const source =
      selectedPosition === "all"
        ? filteredCandidates.filter((c) =>
            positionsMatch(c.position, "President"),
          )
        : chartCandidates;
    const peers = source.length ? source : chartCandidates;
    return [...peers]
      .sort((a, b) => b.votes - a.votes)
      .map((c) => ({
        id: c.id,
        name: shortName(c.name),
        fullName: c.name,
        votes: c.votes,
        fill: getCandidateBarColor(c, peers),
        party: c.party || "Independent",
      }));
  }, [chartCandidates, filteredCandidates, selectedPosition]);

  const resultsTitle =
    electionStatus === "final"
      ? `${electionYear ?? selectedYear} Results`
      : "Live Results";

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

  const seatsLabel =
    electionStatus === "final" ? "Positions won" : "Positions leading";

  const donutTitle =
    selectedPosition === "all"
      ? "President race share"
      : `${selectedPosition} share`;

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: navClearance }}
        refreshControl={refreshControl}
      >
        <ContentShell>
          <PageHeader
            title={resultsTitle}
            right={
              <ChartViewToggle value={chartView} onChange={setChartView} />
            }
          />

          <OfflineBanner showingCachedResults={source === "cache"} />

          <View className="gap-5 px-4 pb-4 pt-1">
            {chartView !== "seats" ? (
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

            {chartView === "bars" ? (
              <RaceBarsView
                visiblePositions={visiblePositions}
                candidates={filteredCandidates}
                displayProgress={displayProgress}
                colors={colors}
                animKey={animKey}
              />
            ) : null}

            {chartView === "compare" ? (
              <CompareView
                compareData={compareData}
                campPair={campPair}
                displayProgress={displayProgress}
                colors={colors}
                animKey={animKey}
              />
            ) : null}

            {chartView === "donut" ? (
              <DonutView
                donutData={donutData}
                title={donutTitle}
                colors={colors}
                animKey={animKey}
              />
            ) : null}

            {chartView === "seats" ? (
              showSeatsView ? (
                <SeatsView
                  label={seatsLabel}
                  standing={seatsStanding}
                  campPair={campPair}
                  selectedParty={activeSeatsParty}
                  onSelectParty={setSelectedSeatsParty}
                  colors={colors}
                  animKey={`${animKey}-seats-${activeSeatsParty}`}
                />
              ) : (
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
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
