import { useEffect, useMemo, useState } from "react";
import { ScrollView, View, type DimensionValue } from "react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { OfflineBanner } from "@/components/OfflineBanner";
import { PageHeader } from "@/components/PageHeader";
import { SelectField } from "@/components/SelectField";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getCandidateBarColor } from "@/lib/partyColors";
import { getPositionRank, positionsMatch } from "@/lib/positions";

const normalizeLocationName = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export default function ResultsScreen() {
  const {
    data: {
      candidates,
      positions,
      pollingStations: adminPollingStations,
      status: electionStatus,
      electionYear,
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
  const [barsReady, setBarsReady] = useState(false);
  const [displayProgress, setDisplayProgress] = useState(0);

  useEffect(() => {
    setSelectedPosition("all");
    setSelectedStation("all");
  }, [selectedYear]);

  useEffect(() => {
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
  }, [selectedPosition, selectedStation, selectedYear]);

  const pollingStationOptions = useMemo(() => {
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
  }, [adminPollingStations, candidates]);

  const orderedPositions = useMemo(
    () =>
      [...positions].sort((a, b) => getPositionRank(a) - getPositionRank(b)),
    [positions],
  );

  const selectedStationConfig = pollingStationOptions.find(
    (station) => station.value === selectedStation,
  ) ?? { value: "all", label: "All Faculties" };

  const visiblePositions =
    selectedPosition === "all"
      ? orderedPositions
      : orderedPositions.filter((position) => position === selectedPosition);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: navClearance }}
        refreshControl={refreshControl}
      >
        <ContentShell>
        <PageHeader
          title={
            electionStatus === "final"
              ? `${electionYear ?? selectedYear} Results`
              : "Live Results"
          }
        />

        <OfflineBanner showingCachedResults={source === "cache"} />

        <View className="gap-5 px-4 pb-4 pt-1">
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
            <SelectField
              large
              value={selectedStation}
              onChange={setSelectedStation}
              options={pollingStationOptions}
            />
          </View>

          {visiblePositions.map((position) => {
            const positionCandidates = candidates
              .filter((c) => positionsMatch(c.position, position))
              .filter((candidate) => {
                if (selectedStationConfig.value === "all") return true;
                return (
                  normalizeLocationName(candidate.faculty) ===
                  normalizeLocationName(selectedStationConfig.value)
                );
              })
              .sort((a, b) => b.votes - a.votes);
            const totalVotes = positionCandidates.reduce(
              (sum, c) => sum + c.votes,
              0,
            );
            const maxVotes = positionCandidates[0]?.votes ?? 0;

            return (
              <View
                key={position}
                className="rounded-xl border p-4"
                style={{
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
                    positionCandidates.map((candidate) => {
                      const finalFillWidth =
                        maxVotes > 0 ? (candidate.votes / maxVotes) * 100 : 0;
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
                      const barColor = getCandidateBarColor(
                        candidate,
                        positionCandidates,
                      );
                      const width = (
                        barsReady ? `${finalFillWidth}%` : "0%"
                      ) as DimensionValue;
                      const useDarkTextOnBar =
                        barColor === "#facc15" || barColor === "#9ca3af";
                      // Label sits on the fill only when the bar is wide enough;
                      // otherwise it stays on the grey track in the bar color.
                      const labelOnBar =
                        barsReady &&
                        candidate.votes > 0 &&
                        finalFillWidth >= 36;
                      const label = `${animatedVotes.toLocaleString()}(${pct}%)`;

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
                            className="h-8 w-full justify-center"
                            style={{
                              position: "relative",
                              backgroundColor: `${colors.muted}66`,
                              overflow: "hidden",
                            }}
                          >
                            <View
                              className="h-full flex-row items-center justify-end"
                              style={{
                                width,
                                minWidth:
                                  barsReady && finalFillWidth > 0 ? 2 : 0,
                                backgroundColor: barColor,
                                paddingHorizontal: labelOnBar ? 10 : 0,
                              }}
                            >
                              {labelOnBar ? (
                                <AppText
                                  className="text-sm leading-none"
                                  style={{
                                    fontFamily: "PlusJakartaSans_700Bold",
                                    color: useDarkTextOnBar
                                      ? "#111111"
                                      : "#ffffff",
                                  }}
                                >
                                  {label}
                                </AppText>
                              ) : null}
                            </View>
                            {!labelOnBar ? (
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
                            ) : null}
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
                  Recorded total {totalVotes.toLocaleString()}
                </AppText>
              </View>
            );
          })}
        </View>
        </ContentShell>
      </ScrollView>
    </View>
  );
}
