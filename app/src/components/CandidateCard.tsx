import { memo } from "react";
import { Pressable, View } from "react-native";
import { Image } from "expo-image";

import { AppText } from "@/components/AppText";
import { getFacultyAcronym } from "@/constants/faculties";
import type { Candidate } from "@/data/types";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getCandidateBarColor } from "@/lib/partyColors";

type Props = {
  candidate: Candidate;
  positionCandidates: Candidate[];
  onPress?: () => void;
  onPhotoPress?: () => void;
};

function CandidateCardComponent({
  candidate,
  positionCandidates,
  onPress,
  onPhotoPress,
}: Props) {
  const { colors } = useThemeColors();
  const badgeColor = getCandidateBarColor(candidate, positionCandidates);

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-start gap-3 rounded-xl border p-4"
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
      }}
    >
      <Pressable onPress={onPhotoPress}>
        <Image
          source={{ uri: candidate.photo }}
          style={{ width: 56, height: 56, borderRadius: 12 }}
          contentFit="cover"
        />
      </Pressable>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <View className="min-w-0 flex-1">
            <AppText
              numberOfLines={1}
              className="text-sm"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: colors.foreground,
              }}
            >
              {candidate.name}
            </AppText>
            <AppText
              className="mt-0.5 text-xs"
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                color: colors.foreground,
              }}
            >
              For {candidate.position}
            </AppText>
          </View>
          <AppText
            className="shrink-0 text-xs"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.mutedForeground,
            }}
          >
            {candidate.year}
          </AppText>
        </View>
        <View className="mt-3 flex-row items-center gap-2">
          <View
            className="rounded-sm px-3 py-1"
            style={{ backgroundColor: badgeColor }}
          >
            <AppText
              className="text-[11px] leading-none"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: "#ffffff",
              }}
            >
              {getFacultyAcronym(candidate.faculty)}
            </AppText>
          </View>
          <View
            className="rounded-sm border px-3 py-1"
            style={{ borderColor: badgeColor }}
          >
            <AppText
              className="text-[11px] leading-none"
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                color: badgeColor,
              }}
            >
              {candidate.party || "Independent"}
            </AppText>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export const CandidateCard = memo(CandidateCardComponent);
