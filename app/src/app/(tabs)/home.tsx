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
  Search,
} from "lucide-react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { SelectField } from "@/components/SelectField";
import { ALL_FACULTIES, normalizeFacultyName } from "@/constants/faculties";
import { images, resolveCandidatePhoto } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { ELECTION_YEAR } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getCandidateBarColor } from "@/lib/partyColors";
import { getPositionRank } from "@/lib/positions";

function RegisteredVotersIcon({
  size = 22,
  color = "#000000",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Image
      source={images.voterIcon}
      style={{ width: size, height: size, tintColor: color }}
      contentFit="contain"
    />
  );
}

function InvalidVotesIcon({
  size = 22,
  color = "#000000",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Image
      source={images.invalidVotesIcon}
      style={{ width: size, height: size, tintColor: color }}
      contentFit="contain"
    />
  );
}

function TotalVotesIcon({
  size = 22,
  color = "#000000",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512">
      <Path
        fill={color}
        d="M494 21.621c-14.947 8.43-29.566 17.581-43.67 29.227l7.318 38.547C471.923 93.66 483.583 95.26 494 95.36v-73.74zm-98.982 24.512c-15.283-.085-32.48 2.596-53.832 6.834l-.22.043-.22.033c-14.77 2.177-40.794 12.065-66.465 38.867l44.27 11.766c.972-1.493 5.936-9.004 6.88-10.555 5.124 3.123 10.248 6.244 15.372 9.365-12.475 20.475-26.742 35.556-43.934 54.522-2.123 4.718.977 8.199 4.36 10.14 5.22 2.931 14.1 3.09 16.437 2.102 23.932-15.768 40.819-35.928 55.963-56.271l5.469.964c11.501 2.031 26.47 1.058 38.707-2.853 11.098-3.548 19.272-9.357 22.662-15.688L432.54 53.65c-12.044-5.214-24.039-7.442-37.523-7.517zM227.932 98.717l-29.436 115.986 9.643.297H311.27l.9-.209 6.804-27.092c-8.86 1.9-18.296-.217-26.557-4.855-5.188-2.913-10.024-7.24-12.621-13.434-7.797-19.938 15.857-37.297 28.724-52.75l-80.59-17.943zM69.562 201l-23 46h418.875l-23-46H334.195l-3.517 14H352v18H160v-18h19.852l3.552-14H69.563zM41 265v222h430V265H41zm14 14h402v194H55V279zm18 18v118.238l34.502-74.994 73.36 31.762 66.652-45.84 37.513 57.273 50.11-4.595 31.3-39.332L439 394.627V297H73zm169.543 54.43l-90.63 62.33 27.01 41.24h95.606l19.666-24.71-51.652-78.86zm-126.045 12.326L74.521 455h82.885l-30.193-46.098 36.144-24.857-46.859-20.29zm253.065.732L297.533 455h140.54l.927-1.166v-36.602l-69.438-52.744zm-49.944 33.854l-23.426 2.148 9.805 14.969 13.621-17.117z"
      />
    </Svg>
  );
}

function PollingStationsIcon({
  size = 22,
  color = "#000000",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 500 500">
      <Path
        fill={color}
        fillRule="evenodd"
        clipRule="evenodd"
        d="m172.003 208.307-62.031-35.814c-.247-.142-.53-.142-.777 0s-.388.387-.388.672v150.885c0 .285.141.53.388.672l130.619 75.413c.247.142.53.142.777 0s.388-.387.388-.672v-3.25c0-.111-.02-.207-.064-.309-5.582-12.863-8.699-27.079-7.956-43.522.536-11.85 3.32-23.25 7.953-33.652.046-.104.067-.202.067-.316v-69.836c0-.285-.141-.53-.388-.672zm146.291 71.122c39.523 0 71.698 33.35 72.859 74.957 1.414 50.82-35.256 77.457-67.398 113.131-1.591 1.766-3.159 3.287-5.462 3.287-2.302 0-3.929-1.464-5.461-3.287-30.147-35.892-69.593-64.864-67.345-114.567 1.852-40.935 33.74-73.521 72.807-73.521zm-.193 35.446c-20.211 0-36.594 16.384-36.594 36.594s16.384 36.594 36.594 36.594c20.211 0 36.594-16.384 36.594-36.594s-16.384-36.594-36.594-36.594zm-101.219-210.5c-2.112-2.413-1.867-6.081.546-8.193 2.413-2.111 6.082-1.867 8.193.546l12.814 14.625c.167.19.393.282.645.262.253-.02.461-.146.596-.361l27.765-44.164c1.709-2.715 5.296-3.53 8.011-1.821s3.53 5.296 1.821 8.011l-32.465 51.641c-2.054 3.265-6.739 3.745-9.423.571-.003-.004-.006-.007-.009-.01zm-9.677-75.178h79.203c6.354 0 11.552 5.198 11.552 11.551v73.757c0 .285.141.53.388.672l79.517 45.909c.247.142.388.387.388.673 0 .285-.141.53-.388.673l-130.681 75.436c-.247.142-.53.142-.776 0l-130.648-75.429c-.247-.143-.388-.387-.388-.672s.141-.53.388-.673l62.048-35.823-.006-.01 17.464-10.083c.247-.143.388-.387.388-.673v-73.757c-.001-6.354 5.197-11.551 11.551-11.551zm79.102 79.029v-66.6c0-.428-.349-.777-.777-.777h-77.448c-.428 0-.777.349-.777.777v110.554c0 .428-.349.777-.777.777-10.425 0-20.849 0-31.274 0-3.218 0-5.826 2.609-5.826 5.826s2.609 5.826 5.826 5.826h143.103c3.217 0 5.826-2.609 5.826-5.826s-2.609-5.826-5.826-5.826h-31.274c-.428 0-.777-.349-.777-.777v-43.954zm-33.675 140.366v48.512c0 .333.198.616.511.73.314.114.649.022.863-.236 34.288-41.419 95.784-40.862 129.418 1.03.21.262.548.36.865.247.316-.112.517-.397.517-.732v-124.977c0-.285-.141-.53-.388-.672-.247-.143-.53-.143-.777 0l-130.621 75.426c-.247.142-.388.387-.388.672z"
      />
    </Svg>
  );
}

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
      icon: RegisteredVotersIcon,
      value: registeredVoters.toLocaleString(),
      label: "Registered Voters",
      plainIcon: true,
    },
    {
      icon: TotalVotesIcon,
      value: totalVotes.toLocaleString(),
      label: "Total Votes",
      plainIcon: true,
    },
    {
      icon: PollingStationsIcon,
      value: String(stationFacultyCount),
      label: "Polling Stations",
      plainIcon: true,
      iconSize: 50,
    },
    {
      icon: InvalidVotesIcon,
      value: recordedInvalidVotes.toLocaleString(),
      label: "Invalid Votes",
      plainIcon: true,
      iconSize: 32,
    },
  ];

  const previewCandidates = [...candidates]
    .sort((a, b) => {
      const rankDelta =
        getPositionRank(a.position) - getPositionRank(b.position);
      if (rankDelta !== 0) return rankDelta;
      return b.votes - a.votes;
    })
    .slice(0, 8);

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
    height: 3.5,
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
                  className="flex-1 items-center py-3.5"
                >
                  <AppText
                    className="text-base"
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
                  {active ? (
                    <View
                      style={underlineStyle(tab === "overview" ? 72 : 96)}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        {activeTab === "overview" ? (
          <>
            <View className="mt-6 px-4" style={{ gap: 12 }}>
              {[0, 2].map((start) => {
                const rowStats = stats.slice(start, start + 2);
                const rowSlotSize = Math.max(
                  44,
                  ...rowStats.map((stat) => {
                    const isPlain = "plainIcon" in stat && stat.plainIcon;
                    const size =
                      "iconSize" in stat && typeof stat.iconSize === "number"
                        ? stat.iconSize
                        : isPlain
                          ? 40
                          : 22;
                    return size + 4;
                  }),
                );
                return (
                <View key={start} className="flex-row" style={{ gap: 12 }}>
                  {rowStats.map((stat) => {
                    const Icon = stat.icon;
                    const iconColor = isDark
                      ? colors.mutedForeground
                      : BrandColors.electionNavy;
                    const isPlain = "plainIcon" in stat && stat.plainIcon;
                    const iconSize =
                      "iconSize" in stat && typeof stat.iconSize === "number"
                        ? stat.iconSize
                        : isPlain
                          ? 40
                          : 22;
                    const iconNode = <Icon size={iconSize} color={iconColor} />;
                    return (
                      <View
                        key={stat.label}
                        className="rounded-xl border p-4"
                        style={{
                          flex: 1,
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                          gap: 10,
                        }}
                      >
                        <View className="mb-1 w-full flex-row items-center justify-between">
                          {isPlain ? (
                            <View
                              className="items-center justify-center"
                              style={{
                                width: rowSlotSize,
                                height: rowSlotSize,
                              }}
                            >
                              {iconNode}
                            </View>
                          ) : (
                            <View
                              className="items-center justify-center rounded-lg p-2.5"
                              style={{
                                width: rowSlotSize,
                                height: rowSlotSize,
                                backgroundColor: colors.muted,
                              }}
                            >
                              {iconNode}
                            </View>
                          )}
                          <AppText
                            className="ml-auto text-2xl"
                            style={{
                              fontFamily: "PlusJakartaSans_800ExtraBold",
                              color: colors.foreground,
                            }}
                          >
                            {stat.value}
                          </AppText>
                        </View>
                        <AppText
                          className="mt-1 w-full text-left text-sm"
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
                );
              })}
            </View>

            <View className="mt-8 px-4">
              <View className="mb-3 flex-row items-center justify-between">
                <AppText
                  className="text-xl"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    color: colors.foreground,
                  }}
                >
                  Candidates
                </AppText>
                <Pressable
                  onPress={() => router.push("/candidates")}
                  className="flex-row items-center gap-0.5"
                  hitSlop={8}
                >
                  <AppText
                    className="text-base"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      color: BrandColors.electionNavy,
                    }}
                  >
                    View all
                  </AppText>
                  <ChevronRight size={18} color={BrandColors.electionNavy} />
                </Pressable>
              </View>
              <View style={{ gap: 12 }}>
                {previewCandidates.map((candidate) => (
                  <Pressable
                    key={candidate.id}
                    onPress={() =>
                      router.push(`/candidates/${candidate.id}`)
                    }
                    className="flex-row items-center gap-4 rounded-xl border p-4"
                    style={{
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    }}
                  >
                    <Image
                      source={resolveCandidatePhoto(candidate.photo)}
                      style={{ width: 56, height: 56, borderRadius: 28 }}
                      contentFit="cover"
                    />
                    <View className="min-w-0 flex-1" style={{ gap: 2 }}>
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
                      <AppText
                        className="text-sm"
                        style={{ color: colors.mutedForeground }}
                      >
                        {candidate.party}
                      </AppText>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

            <View className="mt-8 px-4">
              <Pressable
                onPress={() => router.push("/announcements")}
                className="flex-row items-center justify-between rounded-xl p-5"
                style={{ backgroundColor: BrandColors.electionNavy }}
              >
                <View className="min-w-0 flex-1" style={{ gap: 4 }}>
                  <AppText
                    className="text-base"
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      color: "#ffffff",
                    }}
                  >
                    Latest Announcements
                  </AppText>
                  <AppText
                    className="text-sm"
                    style={{ color: "rgba(255,255,255,0.7)" }}
                  >
                    Updates from the election committee
                  </AppText>
                </View>
                <ChevronRight size={22} color="rgba(255,255,255,0.7)" />
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View className="mt-6 px-4">
              <AppText
                className="mb-3 text-xl"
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
                  className="rounded-full p-2"
                  style={{ backgroundColor: colors.muted }}
                >
                  <ChevronLeft size={20} color={colors.foreground} />
                </Pressable>
                <AppText
                  className="text-base"
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    color: colors.foreground,
                  }}
                >
                  {currentPosition}
                </AppText>
                <Pressable
                  onPress={() => handleArrow("next")}
                  className="rounded-full p-2"
                  style={{ backgroundColor: colors.muted }}
                >
                  <ChevronRight size={20} color={colors.foreground} />
                </Pressable>
              </View>

              <View className="mb-4 flex-row justify-center gap-1.5">
                {leaderboardPositions.map((pos, i) => (
                  <Pressable
                    key={pos}
                    onPress={() => handleManualSwitch(i)}
                    style={{
                      width: i === activePositionIndex ? 24 : 9,
                      height: 9,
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
                  gap: 14,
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
                    <Pressable
                      key={candidate.id}
                      onPress={() =>
                        router.push(`/candidates/${candidate.id}`)
                      }
                      style={{ gap: 6 }}
                    >
                      <View className="min-w-0 flex-row items-center gap-2.5">
                        <Image
                          source={resolveCandidatePhoto(candidate.photo)}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                          contentFit="cover"
                        />
                        <AppText
                          numberOfLines={1}
                          className="flex-1 text-base"
                          style={{
                            fontFamily: "PlusJakartaSans_700Bold",
                            color: colors.foreground,
                          }}
                        >
                          {candidate.name}
                        </AppText>
                      </View>
                      <View
                        className="h-8 w-full"
                        style={{ backgroundColor: `${colors.muted}66` }}
                      >
                        <View
                          className="h-full items-end justify-center pr-2.5"
                          style={{
                            width,
                            minWidth: barsReady && finalBarWidth > 0 ? 2 : 0,
                            backgroundColor: barColor,
                          }}
                        >
                          <AppText
                            className="text-xs leading-none"
                            style={{
                              fontFamily: "PlusJakartaSans_700Bold",
                              color: "#ffffff",
                            }}
                          >
                            {animatedVotes.toLocaleString()}
                          </AppText>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
                <AppText
                  className="pt-1 text-center text-sm italic"
                  style={{ color: colors.mutedForeground }}
                >
                  Leaderboard by votes.
                </AppText>
              </View>
            </View>

            <View className="mt-10 px-4">
              <AppText
                className="mb-4 text-2xl"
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
                      className="flex-1 items-center py-3"
                    >
                      <AppText
                        className="text-base"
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
                      {active ? <View style={underlineStyle(96)} /> : null}
                    </Pressable>
                  );
                })}
              </View>

              <View
                className="mb-4 rounded-xl border px-3.5 py-2.5"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                }}
              >
                <View className="flex-row items-center gap-2.5">
                  <Search size={18} color={colors.mutedForeground} />
                  <TextInput
                    value={facultySearch}
                    onChangeText={setFacultySearch}
                    placeholder="Search..."
                    placeholderTextColor={colors.mutedForeground}
                    className="h-10 flex-1 text-base"
                    style={{
                      color: colors.foreground,
                      fontFamily: "PlusJakartaSans_400Regular",
                    }}
                  />
                </View>
              </View>

              <View>
                {(resultsSubTab === "Faculties"
                  ? filteredFaculties
                  : filteredStations
                ).map((item) => (
                  <View
                    key={item.name}
                    className="flex-row items-center justify-between gap-3 border-b py-4"
                    style={{ borderBottomColor: colors.border }}
                  >
                    <AppText
                      numberOfLines={1}
                      className="min-w-0 flex-1 text-base"
                      style={{
                        fontFamily: "PlusJakartaSans_500Medium",
                        color: colors.foreground,
                      }}
                    >
                      {item.name}
                    </AppText>
                    <AppText
                      className="shrink-0 text-base italic"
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
                    className="py-4 text-center text-base"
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
