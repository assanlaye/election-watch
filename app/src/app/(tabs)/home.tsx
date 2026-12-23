import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Pressable,
  ScrollView,
  TextInput,
  View,
  type GestureResponderEvent,
  type DimensionValue,
} from "react-native";
import { ICON_STROKE } from "@/constants/icons";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useAuth, useUser } from "@clerk/expo";
import { useFocusEffect, useRouter } from "expo-router";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Landmark,
  LockKeyhole,
  Search,
  X,
} from "lucide-react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { LiveElectionCard } from "@/components/LiveElectionCard";
import { OfflineBanner } from "@/components/OfflineBanner";
import { SelectField } from "@/components/SelectField";
import { ALL_FACULTIES, normalizeFacultyName } from "@/constants/faculties";
import { ITCA_PROGRAMS } from "@/constants/homeAssociations";
import { resolveCandidatePhoto } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { ELECTION_TITLE } from "@/data/types";
import { useIsOnline } from "@/hooks/useIsOnline";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useVoterEligibility } from "@/hooks/useVoterEligibility";
import { canCastForElectionType } from "@/lib/electionAccess";
import { isItcaUnion, isUtgsuUnion } from "@/lib/electionIsolation";
import {
  backfillHomeUnitToClerk,
  homeUnitFromClerkMetadata,
} from "@/lib/homeUnit";
import {
  BAR_FADE_LOCATIONS,
  getCandidateBarColor,
  getCandidateBarFadeColors,
} from "@/lib/partyColors";
import {
  canonicalizePosition,
  getPositionRank,
  positionsMatch,
} from "@/lib/positions";
import { useBallotStore } from "@/store/ballotStore";
import { usePublicStore, yearsForUnion } from "@/store/publicStore";

/** From assets/icons/registered-voters.svg — fill follows theme like Total Votes. */
function RegisteredVotersIcon({
  size = 22,
  color = BrandColors.electionNavy,
}: {
  size?: number;
  color?: string;
}) {
  // Cropped to the ink so the left edge lines up with the label.
  return (
    <Svg width={size} height={size} viewBox="3.41 2.39 11.22 11.22">
      <Circle cx="8" cy="4.9" r="2.51" fill={color} />
      <Path
        fill={color}
        d="m12.57,10.53v2.01h-2.38c.02-.05.04-.13.06-.22.11-.51.02-.93-.02-1.08-.04-.16-.16-.55-.47-.91-.64-.74-1.59-.78-1.77-.79-.18,0-1.13.05-1.77.79-.31.36-.43.76-.47.91-.04.15-.13.58-.02,1.08.02.09.04.17.06.22h-2.38v-2.01c0-.24.02-.73.33-1.21.65-1,1.95-.97,2.03-.97h4.62c.12,0,1.24.05,1.83.97.32.49.34.98.33,1.21Z"
      />
      <Path
        fill={color}
        d="m8,9.99c-1,0-1.81.81-1.81,1.81s.81,1.81,1.81,1.81,1.81-.81,1.81-1.81-.81-1.81-1.81-1.81Zm-.29,2.55l-.74-.74.31-.31.44.44.93-.93.31.31-1.23,1.23Z"
      />
    </Svg>
  );
}

function TotalVotesIcon({
  size = 22,
  color = BrandColors.electionNavy,
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="41 21.62 465.38 465.38">
      <Path
        fill={color}
        d="M494 21.621c-14.947 8.43-29.566 17.581-43.67 29.227l7.318 38.547C471.923 93.66 483.583 95.26 494 95.36v-73.74zm-98.982 24.512c-15.283-.085-32.48 2.596-53.832 6.834l-.22.043-.22.033c-14.77 2.177-40.794 12.065-66.465 38.867l44.27 11.766c.972-1.493 5.936-9.004 6.88-10.555 5.124 3.123 10.248 6.244 15.372 9.365-12.475 20.475-26.742 35.556-43.934 54.522-2.123 4.718.977 8.199 4.36 10.14 5.22 2.931 14.1 3.09 16.437 2.102 23.932-15.768 40.819-35.928 55.963-56.271l5.469.964c11.501 2.031 26.47 1.058 38.707-2.853 11.098-3.548 19.272-9.357 22.662-15.688L432.54 53.65c-12.044-5.214-24.039-7.442-37.523-7.517zM227.932 98.717l-29.436 115.986 9.643.297H311.27l.9-.209 6.804-27.092c-8.86 1.9-18.296-.217-26.557-4.855-5.188-2.913-10.024-7.24-12.621-13.434-7.797-19.938 15.857-37.297 28.724-52.75l-80.59-17.943zM69.562 201l-23 46h418.875l-23-46H334.195l-3.517 14H352v18H160v-18h19.852l3.552-14H69.563zM41 265v222h430V265H41zm14 14h402v194H55V279zm18 18v118.238l34.502-74.994 73.36 31.762 66.652-45.84 37.513 57.273 50.11-4.595 31.3-39.332L439 394.627V297H73zm169.543 54.43l-90.63 62.33 27.01 41.24h95.606l19.666-24.71-51.652-78.86zm-126.045 12.326L74.521 455h82.885l-30.193-46.098 36.144-24.857-46.859-20.29zm253.065.732L297.533 455h140.54l.927-1.166v-36.602l-69.438-52.744zm-49.944 33.854l-23.426 2.148 9.805 14.969 13.621-17.117z"
      />
    </Svg>
  );
}

const unions = [
  { value: "UTGSU", label: "UTGSU", disabled: false },
  { value: "ITCA", label: "ITCA", disabled: false },
  { value: "AESSA", label: "AESSA (Coming Soon)", disabled: true },
  { value: "AESA", label: "AESA (Coming Soon)", disabled: true },
  { value: "ECOMANSA", label: "ECOMANSA", disabled: false },
  { value: "EDUSA", label: "EDUSA (Coming Soon)", disabled: true },
  { value: "JSA", label: "JSA (Coming Soon)", disabled: true },
  { value: "LSA", label: "LSA (Coming Soon)", disabled: true },
  { value: "SSA", label: "SSA (Coming Soon)", disabled: true },
  { value: "SoSHSA", label: "SoSHSA", disabled: false },
  { value: "SAPEH", label: "SAPEH (Coming Soon)", disabled: true },
  { value: "UTG-DA", label: "UTG-DA (Coming Soon)", disabled: true },
  { value: "UNIGAMSA", label: "UNIGAMSA (Coming Soon)", disabled: true },
  { value: "UTG-NSA", label: "UTG-NSA (Coming Soon)", disabled: true },
  { value: "FoUTG", label: "FoUTG (Coming Soon)", disabled: true },
];

export default function HomeScreen() {
  const router = useRouter();
  const { colors, isDark } = useThemeColors();
  const accent = colors.primary;
  // Filter/chrome icons: crisp on dark elevated pills (avoid soft blue wash).
  const filterIconColor = isDark ? colors.foreground : BrandColors.electionNavy;
  // Stat glyphs: brand accent so they don't look disabled in dark.
  const statIconColor = isDark ? "#ffffff" : BrandColors.electionNavy;
  const miniNavColor = isDark ? "#ffffff" : accent;
  const eligibilityAccent = isDark ? "#F87171" : "#B91C1C";
  const navClearance = useFloatingNavClearance();
  const {
    data: {
      candidates,
      positions,
      pollingStations,
      recordedTotalVotes,
      registeredVoters,
      approvedStationVoteTotalsByName,
      status: electionStatus,
      closesAt,
      votingOpen,
      electionId,
      resultsVisibility,
      resultsPublishedAt,
      officialResultsScope,
    },
    selectedYear,
    selectedUnion,
    setSelectedYear,
    setSelectedUnion,
    source,
    awaitingElection,
    isLoading,
    error: loadError,
    refresh,
  } = usePublicAppData();
  const isOnline = useIsOnline();

  const cast = useBallotStore((s) => s.cast);
  const homeUnitCode = useBallotStore((s) => s.homeUnitCode);
  const itcaProgram = useBallotStore((s) => s.itcaProgram);
  const ballotHydrated = useBallotStore((s) => s.hydrated);
  const hydrateBallot = useBallotStore((s) => s.hydrate);
  const syncCastFromServer = useBallotStore((s) => s.syncCastFromServer);
  const startBallot = useBallotStore((s) => s.startBallot);
  /** Vote only for UTGSU + confirmed home association; other unions are browse-only. */
  const canVoteByUnion = canCastForElectionType(
    selectedUnion || ELECTION_TITLE,
    homeUnitCode,
  );
  const { isSignedIn, getToken, userId } = useAuth();
  const { user } = useUser();

  const matNumber =
    typeof user?.unsafeMetadata?.matNumber === "string"
      ? String(user.unsafeMetadata.matNumber).replace(/\D/g, "")
      : "";
  const voterKey =
    userId ||
    (matNumber ? `mat:${matNumber}` : "") ||
    user?.primaryEmailAddress?.emailAddress ||
    "";

  const { eligibility, retry: retryEligibility } = useVoterEligibility({
    electionId,
    voterId: userId,
    enabled: canVoteByUnion && isSignedIn === true && isOnline &&
      votingOpen === true && !awaitingElection,
    getToken,
  });
  // Show the Vote/Voted button only once we know whether this voter has already
  // cast in this election, so it never flashes active and then changes.
  const castCheckKey = `${userId ?? ""}:${electionId ?? ""}`;
  const [castCheckedFor, setCastCheckedFor] = useState<string | null>(null);
  const canVoteSelected =
    eligibility.status === "eligible" &&
    ballotHydrated &&
    castCheckedFor === castCheckKey;

  useFocusEffect(
    useCallback(() => {
      void usePublicStore.getState().refreshLive();
    }, []),
  );

  const pullRefresh = useCallback(async () => {
    await refresh();
    retryEligibility();
    if (!isOnline || !electionId || !isSignedIn) return;
    try {
      const token = await getToken();
      await syncCastFromServer({
        electionId,
        voterKey,
        matNumber: matNumber || undefined,
        accessToken: token,
      });
    } catch {
      // Keep local cast state on failure.
    }
  }, [
    refresh,
    retryEligibility,
    isOnline,
    electionId,
    isSignedIn,
    voterKey,
    matNumber,
    getToken,
    syncCastFromServer,
  ]);
  const { refreshControl } = usePullToRefresh(pullRefresh);

  const yearsByUnion = usePublicStore((s) => s.yearsByUnion);
  const years = useMemo(() => {
    if (awaitingElection) {
      return [{ value: "", label: "Loading…", disabled: true }];
    }
    const list = yearsForUnion(selectedUnion, yearsByUnion);
    if (list.length === 0) {
      return [{ value: "", label: "No election", disabled: true }];
    }
    return list.map((y) => ({ value: y, label: y, disabled: false }));
  }, [awaitingElection, selectedUnion, yearsByUnion]);

  const [activeTab, setActiveTab] = useState<"overview" | "results">("overview");
  const [facultySearch, setFacultySearch] = useState("");
  const [facultySearchFocused, setFacultySearchFocused] = useState(false);
  const [resultsSubTab, setResultsSubTab] = useState<
    "Faculties" | "Faculties by Center"
  >("Faculties");
  const [activePositionIndex, setActivePositionIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [barsReady, setBarsReady] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(0);

  const touchStart = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const clerkHome = homeUnitFromClerkMetadata(
      user?.unsafeMetadata as Record<string, unknown> | undefined,
    );
    if (!user) return;
    void hydrateBallot(clerkHome, user.id).then(() => {
      void backfillHomeUnitToClerk(user);
    });
  }, [hydrateBallot, user]);

  // One-vote rule follows the server: wipe unlocks Vote; a real ballot stays Voted.
  // Keep getToken out of effect deps — its identity churn was re-firing sync and
  // wiping mid-ballot drafts (progress jumping back to step 1 / ~8%).
  const syncCast = useEffectEvent(async (signal: AbortSignal) => {
    if (!isOnline || !electionId || !isSignedIn) return;
    const checkKey = castCheckKey;
    // Ignore a late reply for an election the student has switched away from.
    const markChecked = () => {
      if (!signal.aborted) setCastCheckedFor(checkKey);
    };
    // A stalled check must not hide Vote forever; the server still rejects
    // a second ballot.
    const fallback = setTimeout(markChecked, 8_000);
    try {
      const token = await getToken();
      await syncCastFromServer({
        electionId,
        voterKey,
        matNumber: matNumber || undefined,
        accessToken: token,
      });
    } catch {
      // Keep local state on failure.
    } finally {
      clearTimeout(fallback);
      markChecked();
    }
  });

  useEffect(() => {
    const controller = new AbortController();
    void syncCast(controller.signal);
    return () => controller.abort();
  }, [isOnline, electionId, isSignedIn, voterKey, matNumber, syncCastFromServer]);

  const leaderboardPositions = useMemo(() => {
    const seen = new Set<string>();
    const fromCandidates: string[] = [];
    for (const candidate of candidates) {
      const pos = candidate.position?.trim();
      if (!pos) continue;
      const key = canonicalizePosition(pos).toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      // Prefer catalog spelling when it matches; otherwise keep DB label.
      const catalog = positions.find((p) => positionsMatch(p, pos));
      fromCandidates.push(catalog ?? pos);
    }
    return fromCandidates.sort(
      (a, b) => getPositionRank(a) - getPositionRank(b) || a.localeCompare(b),
    );
  }, [candidates, positions]);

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

  const resultsMode = resultsVisibility ?? (resultsPublishedAt ? "official" : "withheld");

  const stats = [
    {
      icon: RegisteredVotersIcon,
      value: registeredVoters.toLocaleString(),
      label: "Registered Voters",
      plainIcon: true,
    },
    ...(resultsMode === "withheld" ? [] : [{
      icon: TotalVotesIcon,
      value: recordedTotalVotes.toLocaleString(),
      label: resultsMode === "official" ? "Published Ballots" : "Ballots Cast",
      plainIcon: true,
    }]),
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
    .filter((c) => positionsMatch(c.position, currentPosition ?? ""))
    .sort((a, b) => b.votes - a.votes);
  const positionTotalVotes = positionCandidates.reduce(
    (sum, c) => sum + c.votes,
    0,
  );

  useEffect(() => {
    if (activeTab !== "results") return;

    setBarsReady(false);
    setDisplayProgress(0);

    const readyTimer = setTimeout(() => setBarsReady(true), 32);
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

    const fromFaculties = ALL_FACULTIES.map((faculty) => {
      const name = normalizeFacultyName(faculty);
      return {
        name,
        votes: approvedVotesByNormalizedFaculty.get(name) || 0,
      };
    }).sort((a, b) => b.votes - a.votes);

    // Archived years use polling-centre keys (ITCA, Kanifing, …).
    if (fromFaculties.every((f) => f.votes === 0)) {
      return Object.entries(approvedStationVoteTotalsByName)
        .map(([name, votes]) => ({ name, votes: Math.max(0, votes || 0) }))
        .sort((a, b) => b.votes - a.votes);
    }

    return fromFaculties;
  }, [approvedStationVoteTotalsByName]);

  useEffect(() => {
    setActivePositionIndex(0);
    setFacultySearch("");
  }, [selectedUnion, selectedYear]);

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

  // ITCA votes are counted by academic program, not faculty.
  const derivedPrograms = useMemo(() => {
    const totals = new Map<string, number>();
    for (const [name, votes] of Object.entries(approvedStationVoteTotalsByName)) {
      const key = name.trim().toUpperCase();
      totals.set(key, (totals.get(key) || 0) + Math.max(0, votes || 0));
    }
    const programs = ITCA_PROGRAMS.map(({ code, label }) => {
      const votes = totals.get(code) || 0;
      totals.delete(code);
      return { name: label as string, votes };
    });
    // Older ballots sit on a station named after the union.
    const others = [...totals]
      .filter(([, votes]) => votes > 0)
      .map(([name, votes]) => ({
        name: name === "ITCA" ? "Unspecified program" : name,
        votes,
      }));
    return [...programs, ...others].sort((a, b) => b.votes - a.votes);
  }, [approvedStationVoteTotalsByName]);

  // Only UTGSU spans faculties, so only it gets the two faculty tabs.
  const showFacultyTabs = isUtgsuUnion(selectedUnion || ELECTION_TITLE);
  const isItca = isItcaUnion(selectedUnion);
  const breakdown = isItca
    ? derivedPrograms
    : showFacultyTabs && resultsSubTab === "Faculties"
      ? derivedFaculties
      : derivedPollingStations;
  const showBreakdownSearch = showFacultyTabs || breakdown.length > 5;
  const filteredBreakdown = showBreakdownSearch
    ? breakdown.filter((item) =>
        item.name.toLowerCase().includes(facultySearch.toLowerCase()),
      )
    : breakdown;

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
    backgroundColor: miniNavColor,
  });

  return (
    <View
      className="flex-1"
      style={{ backgroundColor: colors.background }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <ScrollView
        contentContainerStyle={{ paddingBottom: navClearance }}
        refreshControl={refreshControl}
      >
        <ContentShell>
        <View
          className="border-b px-4 py-3"
          style={{
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
            justifyContent: "center",
          }}
        >
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <SelectField
                value={
                  awaitingElection
                    ? ""
                    : selectedUnion
                }
                options={
                  awaitingElection
                    ? [{ value: "", label: "Loading…", disabled: true }]
                    : unions
                }
                onChange={setSelectedUnion}
                accessibilityLabel="Select union"
                icon={
                  <Landmark
                    size={18}
                    color={filterIconColor}
                    strokeWidth={ICON_STROKE}
                  />
                }
              />
            </View>
            <View style={{ width: 148, flexShrink: 0 }}>
              <SelectField
                value={selectedYear}
                options={years}
                onChange={setSelectedYear}
                accessibilityLabel="Select election year"
                icon={
                  <CalendarDays
                    size={18}
                    color={filterIconColor}
                    strokeWidth={ICON_STROKE}
                  />
                }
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
                      fontFamily: "Manrope_600SemiBold",
                      color: active ? miniNavColor : colors.mutedForeground,
                    }}
                  >
                    {tab === "overview"
                      ? "Overview"
                      : resultsMode === "live"
                        ? "Live Results"
                        : "Results"}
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
            <View className="mt-6" style={{ gap: 12 }}>
              <OfflineBanner
                showingCachedResults={source === "cache"}
                loadError={loadError}
                onRetry={() => void refresh()}
              />
              <View className="px-4" style={{ gap: 12 }}>
                {awaitingElection ? (
                  <View
                    style={{
                      borderRadius: 24,
                      backgroundColor: colors.card,
                      borderWidth: 1,
                      borderColor: colors.border,
                      padding: 20,
                      gap: 14,
                      minHeight: 132,
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        height: 22,
                        width: "48%",
                        borderRadius: 8,
                        backgroundColor: isDark ? "#2A3344" : "#E8ECF3",
                      }}
                    />
                    <View
                      style={{
                        height: 16,
                        width: "32%",
                        borderRadius: 8,
                        backgroundColor: isDark ? "#243042" : "#F0F3F8",
                      }}
                    />
                    <AppText
                      style={{
                        marginTop: 4,
                        fontFamily: "Manrope_500Medium",
                        fontSize: 13,
                        color: colors.mutedForeground,
                      }}
                    >
                      {isLoading
                        ? "Loading current election…"
                        : "Finding open election…"}
                    </AppText>
                  </View>
                ) : (
                  <LiveElectionCard
                    key={`${selectedUnion}-${selectedYear}`}
                    union={selectedUnion || ELECTION_TITLE}
                    year={selectedYear || "—"}
                    status={electionStatus === "final" ? "final" : "live"}
                    closesAt={closesAt}
                    votingOpen={votingOpen}
                    voted={cast}
                    offline={!isOnline}
                    canVote={canVoteSelected}
                    onVote={() => {
                      if (
                        !canVoteSelected ||
                        !electionId ||
                        !ballotHydrated ||
                        electionStatus === "final" ||
                        cast
                      ) {
                        return;
                      }
                      const electionType = selectedUnion || ELECTION_TITLE;
                      if (!startBallot(electionId, electionType)) return;
                      if (!homeUnitCode) {
                        router.push({
                          pathname: "/vote",
                          params: { purpose: "vote" },
                        });
                        return;
                      }
                      // ITCA: pick academic program before the ballot (virtual station).
                      if (electionType.toUpperCase() === "ITCA" && !itcaProgram) {
                        router.push("/vote/program");
                        return;
                      }
                      router.push("/vote/ballot");
                    }}
                  />
                )}

                {eligibility.status === "denied" ? (
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <LockKeyhole
                        size={14}
                        strokeWidth={1.5}
                        color={eligibilityAccent}
                        aria-hidden
                      />
                      <AppText
                        style={{
                          flexShrink: 1,
                          fontSize: 13,
                          fontFamily: "Manrope_500Medium",
                          color: eligibilityAccent,
                        }}
                      >
                        You have view-only access.
                      </AppText>
                    </View>
                    <AppText
                      style={{
                        marginLeft: 22,
                        fontSize: 12,
                        fontFamily: "Manrope_400Regular",
                        color: isDark ? colors.mutedForeground : "#666666",
                      }}
                    >
                      Your matriculation number is not on the voter roster.
                    </AppText>
                  </View>
                ) : eligibility.status === "unavailable" ? (
                  <Pressable onPress={retryEligibility} accessibilityRole="button">
                    <AppText className="text-sm" style={{ color: colors.mutedForeground }}>
                      Couldn’t verify voting eligibility. Tap to retry.
                    </AppText>
                  </Pressable>
                ) : null}

                <View className="flex-row" style={{ gap: 12 }}>
                  {stats.map((stat) => {
                    const Icon = stat.icon;
                    const iconColor = statIconColor;
                    const iconSize = 36;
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
                        <View className="w-full flex-row items-center justify-between">
                          <Icon size={iconSize} color={iconColor} />
                          <AppText
                            className="text-2xl"
                            style={{
                              fontFamily: "Manrope_800ExtraBold",
                              color: colors.foreground,
                            }}
                          >
                            {awaitingElection ? "—" : stat.value}
                          </AppText>
                        </View>
                        <AppText
                          className="w-full text-left text-sm"
                          style={{
                            fontFamily: "Manrope_500Medium",
                            color: colors.mutedForeground,
                          }}
                        >
                          {stat.label}
                        </AppText>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>

            <View className="mt-8 px-4">
              <View className="mb-3 flex-row items-center justify-between">
                <AppText
                  className="text-xl"
                  style={{
                    fontFamily: "Manrope_700Bold",
                    color: colors.foreground,
                  }}
                >
                  Candidates
                </AppText>
                <Pressable
                  onPress={() => router.push("/candidates")}
                  hitSlop={8}
                >
                  <AppText
                    className="text-base"
                    style={{
                      fontFamily: "Manrope_600SemiBold",
                      color: miniNavColor,
                    }}
                  >
                    View all
                  </AppText>
                </Pressable>
              </View>
              <View style={{ gap: 12 }}>
                {awaitingElection ? null : previewCandidates.map((candidate) => (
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
                      source={resolveCandidatePhoto(
                        candidate.photo,
                        "circle",
                        candidate.name,
                      )}
                      style={{ width: 56, height: 56, borderRadius: 28 }}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      recyclingKey={candidate.id}
                      transition={0}
                    />
                    <View className="min-w-0 flex-1" style={{ gap: 2 }}>
                      <AppText
                        numberOfLines={1}
                        className="text-base"
                        style={{
                          fontFamily: "Manrope_700Bold",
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
                style={{
                  backgroundColor: isDark ? "#000000" : BrandColors.electionNavy,
                  borderWidth: isDark ? 1 : 0,
                  borderColor: "#2c2c2c",
                }}
              >
                <View className="min-w-0 flex-1" style={{ gap: 4 }}>
                  <AppText
                    className="text-base"
                    style={{
                      fontFamily: "Manrope_700Bold",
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
        ) : resultsMode === "withheld" ? (
          <View className="mt-6 px-4">
            <OfflineBanner
              showingCachedResults={source === "cache"}
              loadError={loadError}
              onRetry={() => void refresh()}
            />
            <AppText className="py-4 text-base" style={{ color: colors.mutedForeground }}>
              {awaitingElection ? "Loading results…" : "Vote counts will appear when official results are published."}
            </AppText>
          </View>
        ) : (
          <>
            <View className="mt-6">
              <OfflineBanner
                showingCachedResults={source === "cache"}
                loadError={loadError}
                onRetry={() => void refresh()}
              />
              <View className="px-4">
              {resultsMode !== "official" ? (
                <AppText className="mb-3 text-sm" style={{ color: colors.mutedForeground }}>
                  Unofficial vote counts
                </AppText>
              ) : officialResultsScope && officialResultsScope.publishedStations < officialResultsScope.totalStations ? (
                <AppText className="mb-3 text-sm" style={{ color: colors.mutedForeground }}>
                  Official results from {officialResultsScope.publishedStations} of {officialResultsScope.totalStations} polling stations.
                </AppText>
              ) : null}
              <AppText
                className="mb-3 text-xl"
                style={{
                  fontFamily: "Manrope_800ExtraBold",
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
                    fontFamily: "Manrope_700Bold",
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
                          ? accent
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
                {positionCandidates.map((candidate) => {
                  const animatedVotes = Math.round(
                    candidate.votes * displayProgress,
                  );
                  // Fill matches vote share of the race (not leader = full bar).
                  const finalBarWidth =
                    positionTotalVotes > 0
                      ? (candidate.votes / positionTotalVotes) * 100
                      : 0;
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
                          source={resolveCandidatePhoto(
                            candidate.photo,
                            "circle",
                            candidate.name,
                          )}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          recyclingKey={candidate.id}
                          transition={0}
                        />
                        <AppText
                          numberOfLines={1}
                          className="flex-1 text-base"
                          style={{
                            fontFamily: "Manrope_700Bold",
                            color: colors.foreground,
                          }}
                        >
                          {candidate.name}
                        </AppText>
                      </View>
                      <View
                        className="h-8 w-full justify-center"
                        style={{ position: "relative" }}
                      >
                        <View
                          style={{
                            height: "100%",
                            width: "100%",
                            overflow: "hidden",
                            borderRadius: 4,
                          }}
                        >
                          <LinearGradient
                            colors={getCandidateBarFadeColors(barColor)}
                            locations={BAR_FADE_LOCATIONS}
                            start={{ x: 0, y: 0.5 }}
                            end={{ x: 1, y: 0.5 }}
                            style={{
                              height: "100%",
                              width,
                              minWidth: barsReady && finalBarWidth > 0 ? 2 : 0,
                              borderRadius: 4,
                            }}
                          />
                        </View>
                        {/* Always party color — tip fades to white. */}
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
                            className="text-xs leading-none"
                            style={{
                              fontFamily: "Manrope_700Bold",
                              color: barColor,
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
                  fontFamily: "Manrope_800ExtraBold",
                  color: colors.foreground,
                }}
              >
                {resultsMode === "official" ? `${selectedYear} results` : "Unofficial results"}
              </AppText>

              {showFacultyTabs ? (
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
                          fontFamily: "Manrope_600SemiBold",
                          color: active ? miniNavColor : colors.mutedForeground,
                        }}
                      >
                        {tab}
                      </AppText>
                      {active ? <View style={underlineStyle(96)} /> : null}
                    </Pressable>
                  );
                })}
              </View>
              ) : (
                <AppText
                  className="mb-2 text-base"
                  style={{
                    fontFamily: "Manrope_600SemiBold",
                    color: miniNavColor,
                  }}
                >
                  {isItca ? "Programs" : "Polling stations"}
                </AppText>
              )}

              {showBreakdownSearch ? (
              <View
                className="mb-4"
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  borderRadius: 980,
                  paddingLeft: 16,
                  paddingRight: 8,
                  paddingVertical: 4,
                  minHeight: 52,
                  backgroundColor: facultySearchFocused
                    ? isDark
                      ? "rgba(255,255,255,0.06)"
                      : "#F5F6F8"
                    : isDark
                      ? colors.muted
                      : "#EEF0F4",
                  borderWidth: 1.5,
                  borderColor: facultySearchFocused
                    ? accent
                    : "transparent",
                }}
              >
                <Search
                  size={18}
                  color={
                    facultySearchFocused
                      ? filterIconColor
                      : colors.mutedForeground
                  }
                  strokeWidth={ICON_STROKE}
                />
                <TextInput
                  value={facultySearch}
                  onChangeText={setFacultySearch}
                  onFocus={() => setFacultySearchFocused(true)}
                  onBlur={() => setFacultySearchFocused(false)}
                  placeholder="Search..."
                  placeholderTextColor={colors.mutedForeground}
                  autoCorrect={false}
                  returnKeyType="search"
                  style={{
                    flex: 1,
                    fontFamily: "Manrope_500Medium",
                    fontSize: 16,
                    color: colors.foreground,
                    paddingVertical: 10,
                    paddingHorizontal: 0,
                  }}
                />
                {facultySearch.length > 0 ? (
                  <Pressable
                    onPress={() => setFacultySearch("")}
                    hitSlop={8}
                    accessibilityLabel="Clear search"
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isDark ? colors.elevated : "#FFFFFF",
                    }}
                  >
                    <X size={16} color={colors.mutedForeground} strokeWidth={ICON_STROKE} />
                  </Pressable>
                ) : null}
              </View>
              ) : null}

              <View>
                {filteredBreakdown.map((item) => (
                  <View
                    key={item.name}
                    className="flex-row items-center justify-between gap-3 border-b py-4"
                    style={{ borderBottomColor: colors.border }}
                  >
                    <AppText
                      numberOfLines={1}
                      className="min-w-0 flex-1 text-base"
                      style={{
                        fontFamily: "Manrope_500Medium",
                        color: colors.foreground,
                      }}
                    >
                      {item.name}
                    </AppText>
                    <AppText
                      className="shrink-0 text-base italic"
                      style={{
                        fontFamily: "Manrope_600SemiBold",
                        color: colors.mutedForeground,
                      }}
                    >
                      {item.votes.toLocaleString()} votes
                    </AppText>
                  </View>
                ))}
                {filteredBreakdown.length === 0 ? (
                  <AppText
                    className="py-4 text-center text-base"
                    style={{ color: colors.mutedForeground }}
                  >
                    No results found.
                  </AppText>
                ) : null}
              </View>
            </View>
            </View>
          </>
        )}
        </ContentShell>
      </ScrollView>
    </View>
  );
}
