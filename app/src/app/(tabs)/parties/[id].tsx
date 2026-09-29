import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { CandidateCard } from "@/components/CandidateCard";
import { images, resolveCandidatePhoto } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getPositionRank } from "@/lib/positions";

type PartyTab = "info" | "candidates";

type PartyDetailItem = {
  id: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  logo?: number;
  logoGallery?: number[];
  placeholderBg?: string;
  placeholderText?: string;
  matchNames: string[];
};

const PARTY_DETAILS: Record<string, PartyDetailItem> = {
  alliance: {
    id: "alliance",
    name: "UTG INTER-SCHOOL ALLIANCE FOR CHANGE",
    shortName: "Alliance",
    motto: "Securing students' Unionism for the common good",
    color: BrandColors.alliance,
    logo: images.allianceLogo,
    matchNames: ["alliance"],
  },
  coalition: {
    id: "coalition",
    name: "THE SOLUTIONIST-SALVATION COALITION (THE COALITION)",
    shortName: "Coalition",
    motto: "United voices for practical student leadership",
    color: BrandColors.coalition,
    logoGallery: [images.teamSalvationLogo, images.solutionistLogo],
    matchNames: ["coalition", "the coalition"],
  },
};

function matchesParty(candidateParty: string, party: PartyDetailItem) {
  const key = candidateParty.trim().toLowerCase();
  return (
    party.matchNames.includes(key) ||
    key === party.shortName.toLowerCase() ||
    key === party.id
  );
}

export default function PartyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, isDark } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const {
    data: { candidates, partyCamps },
  } = usePublicAppData();
  const [activeTab, setActiveTab] = useState<PartyTab>("info");

  const partyId = (id ?? "").toLowerCase();

  const party = useMemo(() => {
    if (PARTY_DETAILS[partyId]) return PARTY_DETAILS[partyId];

    const camp = partyCamps.find((item) => item.id.toLowerCase() === partyId);
    if (camp) {
      return {
        id: camp.id,
        name: camp.name,
        shortName: camp.shortName || camp.name,
        motto: camp.motto,
        color: camp.color,
        matchNames: [camp.name.toLowerCase(), camp.shortName.toLowerCase()],
      } satisfies PartyDetailItem;
    }

    const fromCandidates = candidates.find(
      (c) =>
        (c.party || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") ===
        partyId,
    );
    if (fromCandidates?.party) {
      const name = fromCandidates.party.trim();
      return {
        id: partyId,
        name,
        shortName: name,
        motto: "Student leadership for campus progress",
        color: BrandColors.electionNavy,
        matchNames: [name.toLowerCase()],
      } satisfies PartyDetailItem;
    }

    return null;
  }, [candidates, partyCamps, partyId]);

  const partyCandidates = useMemo(() => {
    if (!party) return [];
    return candidates
      .filter((c) => matchesParty(c.party || "", party))
      .sort((a, b) => {
        const rankDelta = getPositionRank(a.position) - getPositionRank(b.position);
        if (rankDelta !== 0) return rankDelta;
        return b.votes - a.votes;
      });
  }, [candidates, party]);

  const flagBearer = partyCandidates.find((c) => c.position === "President");

  const underlineStyle = {
    position: "absolute" as const,
    bottom: 0,
    width: 64,
    height: 3.5,
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
    backgroundColor: BrandColors.electionNavy,
  };

  if (!party) {
    return (
      <View
        className="flex-1 items-center justify-center px-4"
        style={{ backgroundColor: colors.background }}
      >
        <AppText
          className="text-base"
          style={{ color: colors.mutedForeground }}
        >
          Party not found
        </AppText>
        <Pressable
          onPress={() => router.replace("/parties")}
          className="mt-4 rounded-lg border px-4 py-2.5"
          style={{ borderColor: colors.border }}
        >
          <AppText
            className="text-sm"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            Back to Parties
          </AppText>
        </Pressable>
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="border-b"
        style={{
          backgroundColor: colors.card,
          borderBottomColor: colors.border,
        }}
      >
        <View className="flex-row items-center gap-2 px-3 py-3">
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            className="rounded-lg p-2"
          >
            <ChevronLeft size={22} color={colors.foreground} />
          </Pressable>
          <AppText
            className="text-base tracking-wide"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            {party.shortName}
          </AppText>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 24,
          paddingBottom: navClearance,
          gap: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center">
          {party.logoGallery && party.logoGallery.length > 0 ? (
            <View className="flex-row items-center justify-center gap-3">
              {party.logoGallery.map((logo, index) => (
                <View
                  key={`${party.id}-logo-${index}`}
                  className="overflow-hidden rounded-full border-4"
                  style={{
                    width: 96,
                    height: 96,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  }}
                >
                  <Image
                    source={logo}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </View>
          ) : party.logo ? (
            <View
              className="overflow-hidden rounded-full border-4"
              style={{
                width: 128,
                height: 128,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <Image
                source={party.logo}
                style={{ width: "100%", height: "100%" }}
                resizeMode="contain"
              />
            </View>
          ) : (
            <View
              className="items-center justify-center rounded-full border-4"
              style={{
                width: 128,
                height: 128,
                borderColor: colors.border,
                backgroundColor: party.placeholderBg || colors.card,
              }}
            >
              <AppText
                className="px-3 text-center text-xl"
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  color: party.placeholderBg ? "#ffffff" : colors.foreground,
                }}
              >
                {party.placeholderText || party.shortName.slice(0, 2)}
              </AppText>
            </View>
          )}
        </View>

        <View
          className="flex-row border-b"
          style={{ borderBottomColor: colors.border }}
        >
          {(
            [
              ["info", "Info"],
              ["candidates", "Candidates"],
            ] as const
          ).map(([tab, label]) => {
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
                  {label}
                </AppText>
                {active ? <View style={underlineStyle} /> : null}
              </Pressable>
            );
          })}
        </View>

        {activeTab === "info" ? (
          <View style={{ gap: 16 }}>
            {(
              [
                ["Party Name", party.name],
                ["Short Name", party.shortName],
                ["Motto", party.motto],
              ] as const
            ).map(([label, value]) => (
              <View
                key={label}
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                }}
              >
                <AppText
                  className="text-xs uppercase"
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    letterSpacing: 1.2,
                    color: colors.mutedForeground,
                  }}
                >
                  {label}
                </AppText>
                <AppText
                  className="mt-2 text-sm"
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    color: colors.foreground,
                  }}
                >
                  {value}
                </AppText>
              </View>
            ))}

            {flagBearer ? (
              <View
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                }}
              >
                <AppText
                  className="text-xs uppercase"
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    letterSpacing: 1.2,
                    color: colors.mutedForeground,
                  }}
                >
                  Flag Bearer
                </AppText>
                <Pressable
                  onPress={() =>
                    router.push(`/candidates/${flagBearer.id}`)
                  }
                  className="mt-2 flex-row items-center gap-3 rounded-lg p-2"
                >
                  <Image
                    source={resolveCandidatePhoto(flagBearer.photo)}
                    style={{ width: 40, height: 40, borderRadius: 8 }}
                    resizeMode="cover"
                  />
                  <AppText
                    className="text-sm"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      color: colors.foreground,
                    }}
                  >
                    {flagBearer.name}
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            <View
              className="rounded-xl border p-4"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <AppText
                className="text-xs uppercase"
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  letterSpacing: 1.2,
                  color: colors.mutedForeground,
                }}
              >
                Color
              </AppText>
              <View
                className="mt-3 rounded-lg border-2"
                style={{
                  width: 48,
                  height: 48,
                  borderColor: colors.border,
                  backgroundColor: party.color,
                }}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            <AppText
              className="px-1 text-lg"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: colors.foreground,
              }}
            >
              Candidates ({partyCandidates.length})
            </AppText>

            {partyCandidates.length > 0 ? (
              <View style={{ gap: 12 }}>
                {partyCandidates.map((candidate) => (
                  <CandidateCard
                    key={candidate.id}
                    candidate={candidate}
                    positionCandidates={partyCandidates.filter(
                      (item) => item.position === candidate.position,
                    )}
                    onPress={() =>
                      router.push(`/candidates/${candidate.id}`)
                    }
                  />
                ))}
              </View>
            ) : (
              <AppText
                className="py-4 text-center text-sm"
                style={{ color: colors.mutedForeground }}
              >
                No candidates from this party
              </AppText>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
