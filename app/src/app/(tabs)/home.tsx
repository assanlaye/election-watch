import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  type GestureResponderEvent,
  type DimensionValue,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import {
  ChevronLeft,
  ChevronRight,
  CircleX,
  MapPin,
  Search,
  Users,
  Vote,
} from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { SelectField } from "@/components/SelectField";
import { ALL_FACULTIES, normalizeFacultyName } from "@/constants/faculties";
import { BrandColors } from "@/constants/themeColors";
import { ELECTION_YEAR } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getCandidateBarColor } from "@/lib/partyColors";
import { getPositionRank } from "@/lib/positions";

const unions = [
  { value: "UTGSU", label: "UTGSU", disabled: false },
  { value: "AESSA", label: "AESSA (Coming Soon)", disabled: true },
  { value: "AESA", label: "AESA (Coming Soon)", disabled: true },
  { value: "ECOMANSA", label: "ECOMANSA (Coming Soon)", disabled: true },
  { value: "EDUSA", label: "EDUSA (Coming Soon)", disabled: true },
  { value: "ITCA", label: "ITCA (Coming Soon)", disabled: true },
  { value: "JSA", label: "JSA (Coming Soon)", disabled: true },
  { value: "LSA", label: "LSA (Coming Soon)", disabled: true },
  { value: "SoSHSA", label: "SoSHSA (Coming Soon)", disabled: true },
  { value: "SAPEH", label: "SAPEH (Coming Soon)", disabled: true },
  { value: "UTG-DA", label: "UTG-DA (Coming Soon)", disabled: true },
  { value: "UNIGAMSA", label: "UNIGAMSA (Coming Soon)", disabled: true },
  { value: "UTG-NSA", label: "UTG-NSA (Coming Soon)", disabled: true },
  { value: "FoUTG", label: "FoUTG (Coming Soon)", disabled: true },
];

const years = [
  { value: "2026", label: "2026", disabled: false },
  { value: "2025", label: "2025 (Coming Soon)", disabled: true },
  { value: "2024", label: "2024 (Coming Soon)", disabled: true },
];

export default function HomeScreen() {
  const router = useRouter();
  const { colors, isDark } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const {
    data: {
      candidates,
      positions,
      pollingStations,
      recordedTotalVotes,
      recordedInvalidVotes,
      registeredVoters,
      approvedStationVoteTotalsByName,
    },
  } = usePublicAppData();

  const [activeTab, setActiveTab] = useState<"overview" | "results">("overview");
  const [selectedUnion, setSelectedUnion] = useState("UTGSU");
  const [selectedYear, setSelectedYear] = useState(ELECTION_YEAR);
  const [facultySearch, setFacultySearch] = useState("");
  const [resultsSubTab, setResultsSubTab] = useState<
    "Faculties" | "Faculties by Center"
  >("Faculties");
  const [activePositionIndex, setActivePositionIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [barsReady, setBarsReady] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(0);

  const touchStart = useRef({ x: 0, y: 0 });

  const leaderboardPositions = useMemo(
    () =>
      [...positions]
        .filter((position) =>
          candidates.some((candidate) => candidate.position === position),
        )
        .sort((a, b) => getPositionRank(a) - getPositionRank(b)),
    [candidates, positions],
  );

  const nextPosition = useCallback(() => {
    setActivePositionIndex((prev) =>
      leaderboardPositions.length
        ? (prev + 1) % leaderboardPositions.length
        : 0,
    );
  }, [leaderboardPositions.length]);

  const prevPosition = useCallback(() => {
    setActivePositionIndex((prev) =>
      leaderboardPositions.length
        ? (prev - 1 + leaderboardPositions.length) % leaderboardPositions.length
        : 0,
    );
  }, [leaderboardPositions.length]);

  useEffect(() => {
    if (!autoPlay || activeTab !== "results") return;
    const interval = setInterval(nextPosition, 4000);
    return () => clearInterval(interval);
  }, [autoPlay, activeTab, nextPosition]);

  const totalVotes =
    recordedTotalVotes ||
    candidates.reduce((sum, candidate) => sum + candidate.votes, 0);

  const stationFacultyCount = useMemo(
    () =>
      new Set(ALL_FACULTIES.map((faculty) => normalizeFacultyName(faculty)))
        .size,
    [],
  );

  const stats = [
    {
      icon: Users,
      value: registeredVoters.toLocaleString(),
      label: "Registered Voters",
    },
    { icon: Vote, value: totalVotes.toLocaleString(), label: "Total Votes" },
    {
      icon: MapPin,
      value: String(stationFacultyCount),
      label: "Polling Stations",
    },
    {
      icon: CircleX,
      value: recordedInvalidVotes.toLocaleString(),
      label: "Invalid Votes",
    },
  ];

  const previewCandidates = candidates
    .filter((c) => c.position === "President")
    .slice(0, 4);

  const currentPosition = leaderboardPositions[activePositionIndex];
  const positionCandidates = [...candidates]
    .filter((c) => c.position === currentPosition)
    .sort((a, b) => b.votes - a.votes);
  const maxVotes = positionCandidates[0]?.votes || 1;

  useEffect(() => {
    if (activeTab !== "results") return;

    setBarsReady(false);
    setDisplayProgress(0);

    const readyTimer = setTimeout(() => setBarsReady(true), 32);
    const duration = 1400;
    const start = Date.now();
    let frame = 0;

    const tick = () => {
      const linear = Math.min((Date.now() - start) / duration, 1);
      setDisplayProgress(1 - Math.pow(1 - linear, 3));
      if (linear < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      clearTimeout(readyTimer);
      cancelAnimationFrame(frame);
    };
  }, [activeTab, currentPosition]);

  const derivedFaculties = useMemo(() => {
    const approvedVotesByNormalizedFaculty = new Map<string, number>();
    Object.entries(approvedStationVoteTotalsByName).forEach(
      ([stationName, votes]) => {
        const normalizedStationName = normalizeFacultyName(stationName);
        approvedVotesByNormalizedFaculty.set(
          normalizedStationName,
          (approvedVotesByNormalizedFaculty.get(normalizedStationName) || 0) +
            Math.max(0, votes || 0),
        );
      },
    );

    return ALL_FACULTIES.map((faculty) => {
      const name = normalizeFacultyName(faculty);
      return {
        name,
        votes: approvedVotesByNormalizedFaculty.get(name) || 0,
      };
    }).sort((a, b) => b.votes - a.votes);
  }, [approvedStationVoteTotalsByName]);

  const derivedPollingStations = useMemo(() => {
    if (pollingStations.length > 0) {
      return pollingStations.map((station) => ({
        name: station.name,
        votes: Math.max(0, approvedStationVoteTotalsByName[station.name] || 0),
      }));
    }

    return Object.entries(approvedStationVoteTotalsByName)
      .map(([name, votes]) => ({ name, votes: Math.max(0, votes || 0) }))
      .sort((a, b) => b.votes - a.votes);
  }, [pollingStations, approvedStationVoteTotalsByName]);

  const filteredFaculties = derivedFaculties.filter((f) =>
    f.name.toLowerCase().includes(facultySearch.toLowerCase()),
  );
  const filteredStations = derivedPollingStations.filter((s) =>
    s.name.toLowerCase().includes(facultySearch.toLowerCase()),
  );

  const onTouchStart = (e: GestureResponderEvent) => {
    touchStart.current = {
      x: e.nativeEvent.pageX,
      y: e.nativeEvent.pageY,
    };
  };

  const onTouchEnd = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - touchStart.current.x;
    const dy = e.nativeEvent.pageY - touchStart.current.y;
    if (Math.abs(dx) > 40 && Math.abs(dy) < 60) {
      if (dx < 0 && activeTab === "overview") setActiveTab("results");
      else if (dx > 0 && activeTab === "results") setActiveTab("overview");
    }
  };

  const handleManualSwitch = (index: number) => {
    setAutoPlay(false);
    setActivePositionIndex(index);
    setTimeout(() => setAutoPlay(true), 10000);
  };

  const handleArrow = (dir: "prev" | "next") => {
    setAutoPlay(false);
    if (dir === "prev") prevPosition();
    else nextPosition();
    setTimeout(() => setAutoPlay(true), 10000);
  };

  const underlineStyle = (width: number) => ({
    position: "absolute" as const,
    bottom: 0,
    left: "50%" as const,
    marginLeft: -(width / 2),
    width,
    height: 3,
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
    backgroundColor: BrandColors.electionNavy,
  });

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: colors.background }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: navClearance }}>
        <View
          className="border-b px-4 pb-4 pt-6"
          style={{
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          }}
        >
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <SelectField
                value={selectedUnion}
                options={unions}
                onChange={setSelectedUnion}
              />
            </View>
            <View style={{ width: 112 }}>
              <SelectField
                value={selectedYear}
                options={years}
                onChange={setSelectedYear}
              />
            </View>
          </View>
        </View>

        <View
          className="border-b"
          style={{
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          }}
        >
          <View className="flex-row">
            {(["overview", "results"] as const).map((tab) => {
              const active = activeTab === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setActiveTab(tab)}
                  className="flex-1 items-center py-3"
                >
                  <AppText
                    className="text-sm"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      color: active
                        ? isDark
                          ? colors.mutedForeground
                          : BrandColors.electionNavy
                        : colors.mutedForeground,
                    }}
                  >
                    {tab === "overview" ? "Overview" : "Live Results"}
                  </AppText>
                  {active ? <View style={underlineStyle(64)} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {activeTab === "overview" ? (
          <>
            <View className="mt-6 px-4" style={{ gap: 12 }}>
              {[0, 2].map((start) => (
                <View key={start} className="flex-row" style={{ gap: 12 }}>
                  {stats.slice(start, start + 2).map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <View
                        key={stat.label}
                        className="rounded-xl border p-4"
                        style={{
                          flex: 1,
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                          gap: 8,
                        }}
                      >
                        <View className="mb-1 w-full flex-row items-center justify-between">
                          <View
                            className="rounded-lg p-2"
                            style={{ backgroundColor: colors.muted }}
                          >
                            <Icon
                              size={20}
                              color={
                                isDark
                                  ? colors.mutedForeground
                                  : BrandColors.electionNavy
                              }
                            />
                          </View>
                          <AppText
                            className="ml-auto text-xl"
                            style={{
                              fontFamily: "PlusJakartaSans_800ExtraBold",
                              color: colors.foreground,
                            }}
                          >
                            {stat.value}
                          </AppText>
                        </View>
                        <AppText
                          className="mt-1 w-full text-left text-[11px]"
                          style={{
                            fontFamily: "PlusJakartaSans_500Medium",
                            color: colors.mutedForeground,
                          }}
                        >
                          {stat.label}
                        </AppText>
                      </View>
                    );
                  })}
                </View>
              ))}
            </View>

            <View className="mt-8 px-4">
              <View className="mb-3 flex-row items-center justify-between">
                <AppText
                  className="text-lg"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    color: colors.foreground,
                  }}
                >
                  Candidates
                </AppText>
                <Pressable
                  onPress={() => router.push("/candidates")}
                  className="flex-row items-center"
                >
                  <AppText
                    className="text-xs"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      color: BrandColors.electionNavy,
                    }}
                  >
                    View all
                  </AppText>
                  <ChevronRight size={14} color={BrandColors.electionNavy} />
                </Pressable>
              </View>
              <View style={{ gap: 10 }}>
                {previewCandidates.map((candidate) => (
                  <View
                    key={candidate.id}
                    className="flex-row items-center gap-4 rounded-xl border p-4"
                    style={{
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    }}
                  >
                    <Image
                      source={{ uri: candidate.photo }}
                      style={{ width: 48, height: 48, borderRadius: 24 }}
                      contentFit="cover"
                    />
                    <View>
                      <AppText
                        className="text-sm"
                        style={{
                          fontFamily: "PlusJakartaSans_700Bold",
                          color: colors.foreground,
                        }}
                      >
                        {candidate.name}
                      </AppText>
                      <AppText
                        className="text-xs"
                        style={{ color: colors.mutedForeground }}
                      >
                        {candidate.party}
                      </AppText>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View className="mt-8 px-4">
              <Pressable
                className="flex-row items-center justify-between rounded-xl p-4"
                style={{ backgroundColor: BrandColors.electionNavy }}
              >
                <View>
                  <AppText
                    className="text-sm"
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      color: "#ffffff",
                    }}
                  >
                    Latest Announcements
                  </AppText>
                  <AppText
                    className="text-xs"
                    style={{ color: "rgba(255,255,255,0.7)" }}
                  >
                    Updates from the election committee
                  </AppText>
                </View>
                <ChevronRight size={20} color="rgba(255,255,255,0.7)" />
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View className="mt-6 px-4">
              <AppText
                className="mb-2 text-xl"
                style={{
                  fontFamily: "PlusJakartaSans_800ExtraBold",
                  color: colors.foreground,
                }}
              >
                Overview – CampusWide
              </AppText>

              <View className="mb-3 flex-row items-center justify-between">
                <Pressable
                  onPress={() => handleArrow("prev")}
                  className="rounded-full p-1.5"
                  style={{ backgroundColor: colors.muted }}
                >
                  <ChevronLeft size={16} color={colors.foreground} />
                </Pressable>
                <AppText
                  className="text-sm"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    color: colors.foreground,
                  }}
                >
                  {currentPosition}
                </AppText>
                <Pressable
                  onPress={() => handleArrow("next")}
                  className="rounded-full p-1.5"
                  style={{ backgroundColor: colors.muted }}
                >
                  <ChevronRight size={16} color={colors.foreground} />
                </Pressable>
              </View>

              <View className="mb-4 flex-row justify-center gap-1.5">
                {leaderboardPositions.map((pos, i) => (
                  <Pressable
                    key={pos}
                    onPress={() => handleManualSwitch(i)}
                    style={{
                      width: i === activePositionIndex ? 20 : 8,
                      height: 8,
                      borderRadius: 999,
                      backgroundColor:
                        i === activePositionIndex
                          ? BrandColors.electionNavy
                          : colors.border,
                    }}
                  />
                ))}
              </View>

              <View
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  gap: 12,
                }}
              >
                {positionCandidates.map((candidate, i) => {
                  const animatedVotes = Math.round(
                    candidate.votes * displayProgress,
                  );
                  const finalBarWidth = (candidate.votes / maxVotes) * 100;
                  const barColor = getCandidateBarColor(
                    candidate,
                    positionCandidates,
                  );
                  const width = (
                    barsReady ? `${finalBarWidth}%` : "0%"
                  ) as DimensionValue;

                  return (
                    <View key={candidate.id} style={{ gap: 4 }}>
                      <View className="min-w-0 flex-row items-center gap-2">
                        <Image
                          source={{ uri: candidate.photo }}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 14,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                          contentFit="cover"
                        />
                        <AppText
                          numberOfLines={1}
                          className="flex-1 text-sm"
                          style={{
                            fontFamily: "PlusJakartaSans_700Bold",
                            color: colors.foreground,
                          }}
                        >
                          {candidate.name}
                        </AppText>
                      </View>
                      <View
                        className="h-7 w-full"
                        style={{ backgroundColor: `${colors.muted}66` }}
                      >
                        <View
                          className="h-full items-end justify-center pr-2"
                          style={{
                            width,
                            minWidth: barsReady && finalBarWidth > 0 ? 2 : 0,
                            backgroundColor: barColor,
                          }}
                        >
                          <AppText
                            className="text-[11px] leading-none"
                            style={{
                              fontFamily: "PlusJakartaSans_700Bold",
                              color: "#ffffff",
                            }}
                          >
                            {animatedVotes.toLocaleString()}
                          </AppText>
                        </View>
                      </View>
                    </View>
                  );
                })}
                <AppText
                  className="pt-1 text-center text-xs italic"
                  style={{ color: colors.mutedForeground }}
                >
                  Leaderboard by votes.
                </AppText>
              </View>
            </View>

            <View className="mt-10 px-4">
              <AppText
                className="mb-4 text-xl"
                style={{
                  fontFamily: "PlusJakartaSans_800ExtraBold",
                  color: colors.foreground,
                }}
              >
                Real-time results
              </AppText>

              <View
                className="mb-4 flex-row border-b"
                style={{ borderBottomColor: colors.border }}
              >
                {(["Faculties", "Faculties by Center"] as const).map((tab) => {
                  const active = resultsSubTab === tab;
                  return (
                    <Pressable
                      key={tab}
                      onPress={() => setResultsSubTab(tab)}
                      className="flex-1 items-center py-2.5"
                    >
                      <AppText
                        className="text-sm"
                        style={{
                          fontFamily: "PlusJakartaSans_600SemiBold",
                          color: active
                            ? isDark
                              ? colors.mutedForeground
                              : BrandColors.electionNavy
                            : colors.mutedForeground,
                        }}
                      >
                        {tab}
                      </AppText>
                      {active ? <View style={underlineStyle(80)} /> : null}
                    </Pressable>
                  );
                })}
              </View>

              <View className="relative mb-4">
                <View className="absolute left-3 top-3 z-10">
                  <Search size={16} color={colors.mutedForeground} />
                </View>
                <TextInput
                  value={facultySearch}
                  onChangeText={setFacultySearch}
                  placeholder="Search..."
                  placeholderTextColor={colors.mutedForeground}
                  className="h-10 rounded-lg border pl-9 pr-3 text-sm"
                  style={{
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    color: colors.foreground,
                    fontFamily: "PlusJakartaSans_400Regular",
                  }}
                />
              </View>

              <View>
                {(resultsSubTab === "Faculties"
                  ? filteredFaculties
                  : filteredStations
                ).map((item) => (
                  <View
                    key={item.name}
                    className="flex-row items-center justify-between gap-3 border-b py-3.5"
                    style={{ borderBottomColor: colors.border }}
                  >
                    <AppText
                      numberOfLines={1}
                      className="min-w-0 flex-1 text-sm"
                      style={{
                        fontFamily: "PlusJakartaSans_500Medium",
                        color: colors.foreground,
                      }}
                    >
                      {item.name}
                    </AppText>
                    <AppText
                      className="shrink-0 text-sm italic"
                      style={{
                        fontFamily: "PlusJakartaSans_600SemiBold",
                        color: colors.mutedForeground,
                      }}
                    >
                      {item.votes.toLocaleString()} votes
                    </AppText>
                  </View>
                ))}
                {(resultsSubTab === "Faculties"
                  ? filteredFaculties
                  : filteredStations
                ).length === 0 ? (
                  <AppText
                    className="py-4 text-center text-sm"
                    style={{ color: colors.mutedForeground }}
                  >
                    No results found.
                  </AppText>
                ) : null}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}
