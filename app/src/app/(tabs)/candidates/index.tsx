import { useMemo, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";

import { CandidateCard } from "@/components/CandidateCard";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { PageHeader } from "@/components/PageHeader";
import { PhotoPreviewModal } from "@/components/SelectField";
import { AppText } from "@/components/AppText";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { TABLET_MIN } from "@/lib/layout";
import { getPositionRank, positionsMatch } from "@/lib/positions";

export default function CandidatesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const {
    data: { candidates, positions },
    awaitingElection,
    refresh,
  } = usePublicAppData();
  const { colors, isDark } = useThemeColors();
  const accent = colors.primary;
  const navClearance = useFloatingNavClearance();
  const { refreshControl } = usePullToRefresh(refresh);
  const [activePosition, setActivePosition] = useState("All");
  const [preview, setPreview] = useState<{
    src: string | number | { uri?: string };
    alt: string;
  } | null>(null);

  const isTablet = width >= TABLET_MIN;

  const orderedPositions = useMemo(
    () => [...positions].sort((a, b) => getPositionRank(a) - getPositionRank(b)),
    [positions],
  );

  const sortedByPosition = useMemo(
    () =>
      positions.reduce<Record<string, typeof candidates>>((acc, position) => {
        acc[position] = candidates
          .filter((c) => positionsMatch(c.position, position))
          .sort((a, b) => b.votes - a.votes);
        return acc;
      }, {}),
    [candidates, positions],
  );

  const filtered = useMemo(() => {
    if (activePosition === "All") {
      return [...candidates].sort((a, b) => {
        const rankDelta =
          getPositionRank(a.position) - getPositionRank(b.position);
        if (rankDelta !== 0) return rankDelta;
        return b.votes - a.votes;
      });
    }
    return [...candidates]
      .filter((c) => positionsMatch(c.position, activePosition))
      .sort((a, b) => b.votes - a.votes);
  }, [activePosition, candidates]);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: navClearance }}
        refreshControl={refreshControl}
      >
        <ContentShell>
          <PageHeader title="Candidates" />

          <View className="px-4 pb-3 pt-1">
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {["All", ...orderedPositions].map((pos) => {
                  const active = activePosition === pos;
                  return (
                    <Pressable
                      key={pos}
                      onPress={() => setActivePosition(pos)}
                      className="shrink-0 rounded-full px-3 py-1.5"
                      style={{
                        backgroundColor: active
                          ? isDark
                            ? "#ffffff"
                            : accent
                          : isDark
                            ? "#1c1c1c"
                            : colors.card,
                        borderWidth: 1,
                        borderColor: active
                          ? isDark
                            ? "#ffffff"
                            : accent
                          : isDark
                            ? "#2c2c2c"
                            : colors.border,
                      }}
                    >
                      <AppText
                        style={{
                          fontFamily: "Manrope_600SemiBold",
                          fontSize: 12,
                          lineHeight: 16,
                          color: active
                            ? isDark
                              ? "#000000"
                              : "#ffffff"
                            : isDark
                              ? "#ffffff"
                              : colors.mutedForeground,
                        }}
                      >
                        {pos}
                      </AppText>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          <View
            className="px-4"
            style={
              isTablet
                ? {
                    flexDirection: "row",
                    flexWrap: "wrap",
                    marginHorizontal: -6,
                  }
                : { gap: 12 }
            }
          >
            {awaitingElection ? (
              <AppText
                style={{
                  fontFamily: "Manrope_500Medium",
                  color: colors.mutedForeground,
                  paddingVertical: 24,
                }}
              >
                Loading candidates…
              </AppText>
            ) : filtered.map((candidate) => {
              const positionCandidates =
                sortedByPosition[candidate.position] ?? [];
              return (
                <View
                  key={candidate.id}
                  style={
                    isTablet
                      ? {
                          width: "50%",
                          paddingHorizontal: 6,
                          marginBottom: 12,
                        }
                      : { width: "100%" }
                  }
                >
                  <CandidateCard
                    candidate={candidate}
                    positionCandidates={positionCandidates}
                    onPress={() => router.push(`/candidates/${candidate.id}`)}
                    onPhotoPress={() =>
                      setPreview({ src: candidate.photo, alt: candidate.name })
                    }
                  />
                </View>
              );
            })}
          </View>
        </ContentShell>
      </ScrollView>

      <PhotoPreviewModal
        uri={preview?.src ?? null}
        alt={preview?.alt}
        onClose={() => setPreview(null)}
      />
    </View>
  );
}
