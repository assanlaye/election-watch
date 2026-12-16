import { useEffect, useState } from "react";
import { Pressable, ScrollView, Share, View } from "react-native";
import { useLocalSearchParams } from "expo-router";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { PageHeader } from "@/components/PageHeader";
import { BrandColors } from "@/constants/themeColors";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { fetchCandidateManifesto } from "@/lib/api";

export default function CandidateManifestoScreen() {
  const { id, year } = useLocalSearchParams<{ id: string; year: string }>();
  const {
    data: { candidates },
  } = usePublicAppData();
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const [manifestoText, setManifestoText] = useState<string | null>(null);

  const candidate = candidates.find((c) => c.id === id);
  const electionYear = Number(year);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void fetchCandidateManifesto(id)
      .then((res) => {
        if (!cancelled) setManifestoText(res.manifesto);
      })
      .catch(() => {
        if (!cancelled) setManifestoText(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (!candidate || Number.isNaN(electionYear)) {
    return (
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <PageHeader
          title="Not Found"
          showBack
          backTo={id ? `/candidates/${id}` : "/candidates"}
        />
        <View className="px-4 py-12">
          <AppText
            className="text-center text-base"
            style={{ color: colors.mutedForeground }}
          >
            Manifesto not found.
          </AppText>
        </View>
      </View>
    );
  }

  const firstName = candidate.name.split(" ")[0] ?? "Candidate";
  const body =
    manifestoText?.trim() ||
    candidate.manifesto?.trim() ||
    candidate.shortManifesto?.trim() ||
    "";

  const shareManifesto = async () => {
    const message = [
      `${candidate.name} Manifesto`,
      `Election: ${electionYear}`,
      `Position: For ${candidate.position}`,
      `Party: ${candidate.party}`,
      "",
      body,
    ].join("\n");

    try {
      await Share.share({
        title: `${candidate.name} Manifesto`,
        message,
      });
    } catch {
      // User cancelled or share unavailable.
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: navClearance, gap: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <PageHeader
          title="Manifesto"
          showBack
          backTo={`/candidates/${candidate.id}`}
        />

        <View className="gap-4 px-4">
          <View
            className="rounded-xl border px-4 py-4"
            style={{
              backgroundColor: colors.card,
              borderColor: colors.border,
            }}
          >
            <AppText
              className="text-sm"
              style={{ color: colors.mutedForeground }}
            >
              Election
            </AppText>
            <AppText
              className="mt-1 text-base"
              style={{
                fontFamily: "Manrope_600SemiBold",
                color: colors.foreground,
              }}
            >
              {firstName} {electionYear}-manifesto
            </AppText>

            <AppText
              className="mt-3 text-sm"
              style={{ color: colors.mutedForeground }}
            >
              Candidate
            </AppText>
            <AppText
              className="mt-1 text-base"
              style={{
                fontFamily: "Manrope_600SemiBold",
                color: colors.foreground,
              }}
            >
              {candidate.name}
            </AppText>

            <AppText
              className="mt-3 text-sm"
              style={{ color: colors.mutedForeground }}
            >
              Position
            </AppText>
            <AppText
              className="mt-1 text-base"
              style={{
                fontFamily: "Manrope_600SemiBold",
                color: colors.foreground,
              }}
            >
              For {candidate.position}
            </AppText>
          </View>

          <View
            className="rounded-xl border px-4 py-4"
            style={{
              backgroundColor: colors.card,
              borderColor: colors.border,
            }}
          >
            <AppText
              className="text-base"
              style={{
                fontFamily: "Manrope_600SemiBold",
                color: colors.foreground,
              }}
            >
              Manifesto Text
            </AppText>
            <AppText
              className="mt-3 text-sm leading-5"
              style={{ color: colors.mutedForeground }}
            >
              {body || "Loading manifesto…"}
            </AppText>
          </View>

          <Pressable
            onPress={() => void shareManifesto()}
            className="items-center rounded-lg px-4 py-3.5"
            style={{ backgroundColor: BrandColors.electionNavy }}
          >
            <AppText
              className="text-sm"
              style={{
                fontFamily: "Manrope_600SemiBold",
                color: "#ffffff",
              }}
            >
              Share Manifesto
            </AppText>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
