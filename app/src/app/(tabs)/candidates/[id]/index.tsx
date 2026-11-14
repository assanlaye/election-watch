import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ArrowLeft } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { PageHeader } from "@/components/PageHeader";
import { PhotoPreviewModal } from "@/components/SelectField";
import { getFacultyDisplayName } from "@/constants/faculties";
import { absolutePhotoUri, resolveCandidatePhoto } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { ELECTION_YEAR } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { formatYearLevel } from "@/lib/yearLevel";

const DEFAULT_CANDIDATE_BANNER =
  "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1400&q=80";

type DetailTab = "profile" | "manifesto" | "achievements";

const TABS: { key: DetailTab; label: string }[] = [
  { key: "profile", label: "Profile" },
  { key: "manifesto", label: "Manifesto" },
  { key: "achievements", label: "Track Record" },
];

export default function CandidateDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { colors, isDark } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const {
    data: { candidates },
  } = usePublicAppData();

  const [activeTab, setActiveTab] = useState<DetailTab>("profile");
  const [showPreview, setShowPreview] = useState(false);

  const candidate = useMemo(
    () => candidates.find((c) => c.id === id),
    [candidates, id],
  );

  const firstName = candidate?.name.split(" ")[0] ?? "Candidate";
  const fallbackTimeline = useMemo(
    () => [
      {
        year: "2021",
        title: "Began Student Leadership Journey",
        tag: "FIRST MANDATE",
        description: `${firstName} started representing peers in faculty-level committees and built a reputation for practical problem solving.`,
      },
      {
        year: "2022",
        title: "Launched Academic Support Drive",
        tag: "CAMPUS IMPACT",
        description:
          "Organized peer-led revision clinics and departmental support sessions that improved student participation ahead of semester exams.",
      },
      {
        year: "2024",
        title: "Expanded Welfare & Inclusion Projects",
        tag: "COMMUNITY FIRST",
        description:
          "Coordinated student welfare outreach and inclusive engagement programs across faculties to improve access and representation.",
      },
      {
        year: "2025",
        title: "Built Cross-Faculty Coalition",
        tag: "NATIONWIDE NETWORK",
        description:
          "Formed partnerships across student bodies to push policy ideas focused on transparency, safety, and better campus services.",
      },
    ],
    [firstName],
  );

  const achievementTimeline =
    candidate?.achievements && candidate.achievements.length > 0
      ? candidate.achievements
      : fallbackTimeline;

  if (!candidate) {
    return (
      <View className="flex-1" style={{ backgroundColor: colors.background }}>
        <PageHeader title="Not Found" showBack />
        <View className="px-4 py-12">
          <AppText
            className="text-center text-base"
            style={{ color: colors.mutedForeground }}
          >
            Candidate not found.
          </AppText>
        </View>
      </View>
    );
  }

  const bannerUri = absolutePhotoUri(
    candidate.bannerImage || DEFAULT_CANDIDATE_BANNER,
  );
  const photoSource = resolveCandidatePhoto(
    candidate.photo,
    "circle",
    candidate.name,
  );

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: navClearance }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ position: "relative" }}>
          <Image
            source={{ uri: bannerUri }}
            style={{ width, height: 176 }}
            contentFit="cover"
          />
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: 0,
              bottom: 0,
              backgroundColor: "rgba(15, 23, 42, 0.35)",
            }}
          />
          <Pressable
            onPress={() => router.replace("/candidates")}
            accessibilityLabel="Back to candidates"
            hitSlop={8}
            style={{
              position: "absolute",
              left: 16,
              top: 16,
              zIndex: 10,
              borderRadius: 999,
              backgroundColor: "rgba(0,0,0,0.35)",
              padding: 8,
            }}
          >
            <ArrowLeft size={20} color="#ffffff" />
          </Pressable>

          <Pressable
            onPress={() => setShowPreview(true)}
            style={{
              position: "absolute",
              left: width / 2 - 76,
              bottom: -76,
              height: 152,
              width: 152,
              borderRadius: 76,
              overflow: "hidden",
              borderWidth: 4,
              borderColor: "#ffffff",
              backgroundColor: colors.muted,
              elevation: 4,
              shadowColor: "#000",
              shadowOpacity: 0.2,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 4 },
            }}
          >
            <Image
              source={photoSource}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={candidate.id}
            />
          </Pressable>
        </View>

        <View className="items-center px-4" style={{ paddingTop: 96 }}>
          <AppText
            className="text-center text-2xl"
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              color: colors.foreground,
            }}
          >
            {candidate.name}
          </AppText>
          <View
            className="mt-2.5 rounded-full px-3.5 py-1.5"
            style={{ backgroundColor: BrandColors.electionNavy }}
          >
            <AppText
              className="text-sm"
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                color: "#ffffff",
              }}
            >
              For {candidate.position}
            </AppText>
          </View>
        </View>

        <View
          className="mt-6 border-b"
          style={{
            backgroundColor: colors.card,
            borderBottomColor: colors.border,
          }}
        >
          <View className="flex-row">
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              const underlineWidth =
                tab.key === "achievements" ? 110 : tab.key === "manifesto" ? 90 : 72;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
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
                    {tab.label}
                  </AppText>
                  {active ? (
                    <View
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: "50%",
                        marginLeft: -(underlineWidth / 2),
                        width: underlineWidth,
                        height: 4,
                        borderTopLeftRadius: 999,
                        borderTopRightRadius: 999,
                        backgroundColor: BrandColors.electionNavy,
                      }}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View className="px-4 py-5">
          {activeTab === "profile" ? (
            <View
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              {(
                [
                  ["Fullname:", candidate.name],
                  ["Major:", candidate.department],
                  ["Year:", formatYearLevel(candidate.year)],
                  ["Faculty:", getFacultyDisplayName(candidate.faculty)],
                ] as const
              ).map(([label, value], index, arr) => (
                <View
                  key={label}
                  className="px-4"
                  style={{
                    paddingVertical: 18,
                    borderBottomWidth: index < arr.length - 1 ? 1 : 0,
                    borderBottomColor: colors.border,
                  }}
                >
                  <AppText
                    className="text-base"
                    style={{ color: colors.mutedForeground }}
                  >
                    {label}
                  </AppText>
                  <AppText
                    className="mt-1.5 text-lg"
                    style={{
                      fontFamily:
                        label === "Faculty:"
                          ? "PlusJakartaSans_700Bold"
                          : "PlusJakartaSans_600SemiBold",
                      color: colors.foreground,
                      lineHeight: label === "Faculty:" ? 26 : undefined,
                    }}
                  >
                    {value}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}

          {activeTab === "manifesto" ? (
            <View
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <View className="flex-row items-center justify-between gap-3 px-4 py-5">
                <View className="min-w-0 flex-1">
                  <AppText
                    className="text-base"
                    style={{ color: colors.mutedForeground }}
                  >
                    Election
                  </AppText>
                  <AppText
                    numberOfLines={1}
                    className="mt-1.5 text-lg"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      color: colors.foreground,
                    }}
                  >
                    {firstName} {ELECTION_YEAR}-manifesto
                  </AppText>
                </View>
                <Pressable
                  onPress={() =>
                    router.push(
                      `/candidates/${candidate.id}/manifesto/${ELECTION_YEAR}`,
                    )
                  }
                  hitSlop={8}
                >
                  <AppText
                    className="text-lg"
                    style={{
                      fontFamily: "PlusJakartaSans_600SemiBold",
                      color: isDark
                        ? colors.foreground
                        : BrandColors.electionNavy,
                    }}
                  >
                    View
                  </AppText>
                </Pressable>
              </View>
            </View>
          ) : null}

          {activeTab === "achievements" ? (
            <View
              className="overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <View
                className="border-b px-5 py-5"
                style={{ borderBottomColor: colors.border }}
              >
                <AppText
                  className="text-xs uppercase"
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    letterSpacing: 2.5,
                    color: colors.mutedForeground,
                  }}
                >
                  Track Record Timeline
                </AppText>
                <AppText
                  className="mt-1.5 text-lg"
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    color: colors.foreground,
                  }}
                >
                  Track Record of {candidate.name}
                </AppText>
              </View>

              <View className="relative px-5 pb-6 pt-5">
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: 42,
                    top: 18,
                    bottom: 24,
                    width: 1.5,
                    backgroundColor: BrandColors.info,
                    opacity: 0.45,
                  }}
                />

                <View style={{ gap: 28 }}>
                  {achievementTimeline.map((item, index) => {
                    const isLast = index === achievementTimeline.length - 1;
                    return (
                      <View
                        key={`${item.year}-${item.title}`}
                        style={{ paddingLeft: 60, position: "relative" }}
                      >
                        <View
                          style={{
                            position: "absolute",
                            left: 0,
                            top: 6,
                            height: 14,
                            width: 14,
                            borderRadius: 7,
                            borderWidth: 2,
                            borderColor: isLast
                              ? BrandColors.info
                              : "rgba(59, 143, 232, 0.6)",
                            backgroundColor: isLast
                              ? BrandColors.info
                              : colors.background,
                          }}
                        />
                        <AppText
                          className="text-sm"
                          style={{
                            fontFamily: "PlusJakartaSans_500Medium",
                            letterSpacing: 2,
                            color: colors.mutedForeground,
                          }}
                        >
                          {item.year}
                        </AppText>
                        <AppText
                          className="mt-1.5 text-lg"
                          style={{
                            fontFamily: "PlusJakartaSans_600SemiBold",
                            color: colors.foreground,
                          }}
                        >
                          {item.title}
                        </AppText>
                        {item.tag ? (
                          <View
                            className="mt-2.5 self-start rounded-md border px-2.5 py-1.5"
                            style={{
                              borderColor: colors.border,
                              backgroundColor: colors.background,
                            }}
                          >
                            <AppText
                              className="text-xs uppercase"
                              style={{
                                fontFamily: "PlusJakartaSans_600SemiBold",
                                letterSpacing: 2,
                                color: colors.mutedForeground,
                              }}
                            >
                              {item.tag}
                            </AppText>
                          </View>
                        ) : null}
                        <AppText
                          className="mt-2.5 text-base leading-6"
                          style={{ color: colors.mutedForeground }}
                        >
                          {item.description}
                        </AppText>
                      </View>
                    );
                  })}
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <PhotoPreviewModal
        uri={showPreview ? candidate.photo : null}
        alt={candidate.name}
        onClose={() => setShowPreview(false)}
      />
    </View>
  );
}
