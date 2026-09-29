import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";

import { CandidateCard } from "@/components/CandidateCard";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { PageHeader } from "@/components/PageHeader";
import { PhotoPreviewModal } from "@/components/SelectField";
import { AppText } from "@/components/AppText";
import { BrandColors } from "@/constants/themeColors";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getPositionRank } from "@/lib/positions";

export default function CandidatesScreen() {
  const router = useRouter();
  const {
    data: { candidates, positions },
  } = usePublicAppData();
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const [activePosition, setActivePosition] = useState("All");
  const [preview, setPreview] = useState<{
    src: string | number | { uri?: string };
    alt: string;
  } | null>(null);

  const orderedPositions = useMemo(
    () => [...positions].sort((a, b) => getPositionRank(a) - getPositionRank(b)),
    [positions],
  );

  const sortedByPosition = useMemo(
    () =>
      positions.reduce<Record<string, typeof candidates>>((acc, position) => {
        acc[position] = candidates
          .filter((c) => c.position === position)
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
      .filter((c) => c.position === activePosition)
      .sort((a, b) => b.votes - a.votes);
  }, [activePosition, candidates]);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: navClearance }}>
        <PageHeader title="Candidates" />

        <View className="px-4 py-3.5">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2.5">
              {["All", ...orderedPositions].map((pos) => {
                const active = activePosition === pos;
                return (
                  <Pressable
                    key={pos}
                    onPress={() => setActivePosition(pos)}
                    className="shrink-0 rounded-full px-4 py-2.5"
                    style={{
                      backgroundColor: active
                        ? BrandColors.electionNavy
                        : colors.muted,
                    }}
                  >
                    <AppText
                      className="text-sm"
                      style={{
                        fontFamily: "PlusJakartaSans_600SemiBold",
                        color: active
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

        <View className="gap-3 px-4">
          {filtered.map((candidate) => {
            const positionCandidates =
              sortedByPosition[candidate.position] ?? [];
            return (
              <CandidateCard
                key={candidate.id}
                candidate={candidate}
                positionCandidates={positionCandidates}
                onPress={() => router.push(`/candidates/${candidate.id}`)}
                onPhotoPress={() =>
                  setPreview({ src: candidate.photo, alt: candidate.name })
                }
              />
            );
          })}
        </View>
      </ScrollView>

      <PhotoPreviewModal
        uri={preview?.src ?? null}
        alt={preview?.alt}
        onClose={() => setPreview(null)}
      />
    </View>
  );
}
