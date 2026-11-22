import { memo } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/AppText";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { getFacultyAcronym } from "@/constants/faculties";
import type { Candidate } from "@/data/types";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getCandidateBarColor } from "@/lib/partyColors";
import { getPartyChipLabel } from "@/lib/partyLabels";
import { formatYearLevel } from "@/lib/yearLevel";

type Props = {
  candidate: Candidate;
  positionCandidates: Candidate[];
  onPress?: () => void;
  onPhotoPress?: () => void;
  /** Smaller proportions for onboarding only — does not affect the Candidates tab. */
  compact?: boolean;
};

function CandidateCardComponent({
  candidate,
  positionCandidates,
  onPress,
  onPhotoPress,
  compact = false,
}: Props) {
  const { colors } = useThemeColors();
  const badgeColor = getCandidateBarColor(candidate, positionCandidates);

  if (compact) {
    return (
      <Pressable
        onPress={onPress}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 22,
          borderRadius: 12,
          borderWidth: 1,
          padding: 12,
          backgroundColor: colors.card,
          borderColor: colors.border,
        }}
      >
        <Pressable onPress={onPhotoPress}>
          <CandidatePhoto
            name={candidate.name}
            photo={candidate.photo}
            fallback="box"
            recyclingKey={candidate.id}
            style={{ width: 60, height: 72, borderRadius: 11 }}
          />
        </Pressable>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <AppText
                numberOfLines={1}
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  fontSize: 14,
                  color: colors.foreground,
                }}
              >
                {candidate.name}
              </AppText>
              <AppText
                numberOfLines={1}
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                For {candidate.position}
              </AppText>
            </View>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                fontSize: 12,
                color: colors.mutedForeground,
                flexShrink: 0,
              }}
            >
              {formatYearLevel(candidate.year)}
            </AppText>
          </View>
          <View
            style={{
              marginTop: 10,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <View
              style={{
                borderRadius: 4,
                paddingHorizontal: 10,
                paddingVertical: 4,
                backgroundColor: badgeColor,
              }}
            >
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  fontSize: 10,
                  lineHeight: 12,
                  color: "#ffffff",
                }}
              >
                {getFacultyAcronym(candidate.faculty)}
              </AppText>
            </View>
            <View
              style={{
                borderRadius: 4,
                borderWidth: 1,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderColor: badgeColor,
              }}
            >
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  fontSize: 10,
                  lineHeight: 12,
                  color: badgeColor,
                }}
              >
                {getPartyChipLabel(candidate.party)}
              </AppText>
            </View>
            {candidate.unopposed ? (
              <View
                style={{
                  borderRadius: 4,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  backgroundColor: colors.muted,
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 10,
                    lineHeight: 12,
                    color: colors.mutedForeground,
                  }}
                >
                  Unopposed
                </AppText>
              </View>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3.5 rounded-xl border p-4"
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
      }}
    >
      <Pressable onPress={onPhotoPress}>
        <CandidatePhoto
          name={candidate.name}
          photo={candidate.photo}
          fallback="box"
          recyclingKey={candidate.id}
            style={{ width: 78, height: 92, borderRadius: 14 }}
        />
      </Pressable>
      <View className="min-w-0 flex-1">
        <View className="flex-row items-start justify-between gap-2">
          <View className="min-w-0 flex-1" style={{ gap: 2 }}>
            <AppText
              numberOfLines={2}
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 14,
                lineHeight: 18,
                color: colors.foreground,
              }}
            >
              {candidate.name}
            </AppText>
            <AppText
              numberOfLines={1}
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                fontSize: 11,
                lineHeight: 14,
                color: colors.foreground,
              }}
            >
              For {candidate.position}
            </AppText>
          </View>
          <AppText
            className="shrink-0 text-sm"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.mutedForeground,
            }}
          >
            {formatYearLevel(candidate.year)}
          </AppText>
        </View>
        <View className="mt-3.5 flex-row items-center gap-2">
          <View
            className="rounded-sm px-3.5 py-1.5"
            style={{ backgroundColor: badgeColor }}
          >
            <AppText
              className="text-xs leading-none"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: "#ffffff",
              }}
            >
              {getFacultyAcronym(candidate.faculty)}
            </AppText>
          </View>
          <View
            className="rounded-sm border px-3.5 py-1.5"
            style={{ borderColor: badgeColor }}
          >
            <AppText
              className="text-xs leading-none"
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                color: badgeColor,
              }}
            >
              {getPartyChipLabel(candidate.party)}
            </AppText>
          </View>
          {candidate.unopposed ? (
            <View
              className="rounded-sm px-3.5 py-1.5"
              style={{ backgroundColor: colors.muted }}
            >
              <AppText
                className="text-xs leading-none"
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  color: colors.mutedForeground,
                }}
              >
                Unopposed
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export const CandidateCard = memo(CandidateCardComponent);
