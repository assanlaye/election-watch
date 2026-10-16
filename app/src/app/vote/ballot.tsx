import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft, ShieldAlert } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";

import { AppText } from "@/components/AppText";
import { VoteCandidateCard } from "@/components/VoteCandidateCard";
import { BrandColors } from "@/constants/themeColors";
import { images, resolveCandidatePhoto } from "@/constants/images";
import { POSITIONS } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useBallotStore } from "@/store/ballotStore";

export default function VoteBallotScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const {
    data: { candidates },
  } = usePublicAppData();

  const pollingStation = useBallotStore((s) => s.pollingStation);
  const selections = useBallotStore((s) => s.selections);
  const positionIndex = useBallotStore((s) => s.positionIndex);
  const phase = useBallotStore((s) => s.phase);
  const cast = useBallotStore((s) => s.cast);
  const selectCandidate = useBallotStore((s) => s.selectCandidate);
  const setPositionIndex = useBallotStore((s) => s.setPositionIndex);
  const goReview = useBallotStore((s) => s.goReview);
  const backToBallot = useBallotStore((s) => s.backToBallot);
  const submit = useBallotStore((s) => s.submit);

  const ballotPositions = useMemo(
    () =>
      POSITIONS.filter((position) =>
        candidates.some((c) => c.position === position),
      ),
    [candidates],
  );

  const currentPosition = ballotPositions[positionIndex];
  const positionCandidates = useMemo(
    () =>
      currentPosition
        ? candidates.filter((c) => c.position === currentPosition)
        : [],
    [candidates, currentPosition],
  );

  const onVoteFor = (candidateId: string) => {
    if (!currentPosition) return;
    selectCandidate(currentPosition, candidateId);
    if (positionIndex >= ballotPositions.length - 1) {
      goReview();
      return;
    }
    setPositionIndex(positionIndex + 1);
  };

  const onShare = async () => {
    try {
      await Share.share({
        message:
          "I voted in the UTGSU election on Election Watch. #IVoted #UTGSU",
      });
    } catch {
      // user dismissed share sheet
    }
  };

  const headerBack = () => {
    if (phase === "done") {
      router.replace("/home");
      return;
    }
    if (phase === "review") {
      setPositionIndex(Math.max(0, ballotPositions.length - 1));
      backToBallot();
      return;
    }
    if (positionIndex > 0) {
      setPositionIndex(positionIndex - 1);
      return;
    }
    router.back();
  };

  // Already cast or no station (except done) — keep done reachable
  if (!cast && !pollingStation && phase !== "done") {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
          padding: 24,
        }}
      >
        <AppText
          style={{
            fontFamily: "PlusJakartaSans_500Medium",
            color: colors.mutedForeground,
            textAlign: "center",
          }}
        >
          Choose a polling station first.
        </AppText>
        <Pressable
          onPress={() => router.replace("/vote")}
          style={{ marginTop: 16 }}
        >
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              color: BrandColors.electionNavy,
            }}
          >
            Back to stations
          </AppText>
        </Pressable>
      </View>
    );
  }

  if (phase === "done") {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 24,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: 320,
            borderRadius: 28,
            paddingVertical: 40,
            paddingHorizontal: 28,
            backgroundColor: BrandColors.electionNavy,
            alignItems: "center",
            gap: 16,
          }}
        >
          <Image
            source={images.logo}
            style={{ width: 64, height: 64 }}
            contentFit="contain"
          />
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              fontSize: 36,
              color: "#ffffff",
              letterSpacing: -0.5,
            }}
          >
            I Voted
          </AppText>
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_500Medium",
              fontSize: 15,
              color: "rgba(255,255,255,0.85)",
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            Thank you for casting your ballot in the UTGSU election.
          </AppText>
        </View>

        <Pressable
          onPress={() => void onShare()}
          style={{
            marginTop: 28,
            width: "100%",
            maxWidth: 320,
            alignItems: "center",
            borderRadius: 999,
            paddingVertical: 16,
            backgroundColor: BrandColors.electionNavy,
          }}
        >
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              fontSize: 16,
              color: "#ffffff",
            }}
          >
            Share
          </AppText>
        </Pressable>

        <Pressable onPress={() => router.replace("/home")} hitSlop={8}>
          <AppText
            style={{
              marginTop: 18,
              fontFamily: "PlusJakartaSans_500Medium",
              color: colors.mutedForeground,
            }}
          >
            Back to home
          </AppText>
        </Pressable>
      </View>
    );
  }

  if (phase === "review") {
    const rows = ballotPositions
      .map((position) => {
        const id = selections[position];
        const candidate = candidates.find((c) => c.id === id);
        return candidate ? { position, candidate } : null;
      })
      .filter(Boolean) as {
      position: string;
      candidate: (typeof candidates)[number];
    }[];

    const SHEET_BG = "#F4F6FA";

    return (
      <View style={{ flex: 1, backgroundColor: BrandColors.electionNavy }}>
        {/* Title sits on navy — sheet starts below */}
        <View
          style={{
            paddingTop: insets.top + 20,
            paddingHorizontal: 16,
            paddingBottom: 18,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Pressable
            onPress={headerBack}
            hitSlop={{ top: 12, bottom: 12, left: 8, right: 12 }}
            accessibilityLabel="Back"
            style={{
              width: 40,
              height: 40,
              alignItems: "center",
              justifyContent: "center",
              marginLeft: -6,
            }}
          >
            <ChevronLeft size={26} color="#ffffff" strokeWidth={2.25} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 20,
                letterSpacing: -0.3,
                color: "#ffffff",
              }}
            >
              Review your ballot
            </AppText>
            {pollingStation ? (
              <AppText
                numberOfLines={2}
                style={{
                  marginTop: 8,
                  fontFamily: "PlusJakartaSans_400Regular",
                  fontSize: 15,
                  lineHeight: 20,
                  color: "rgba(255,255,255,0.78)",
                }}
              >
                {pollingStation}
              </AppText>
            ) : null}
          </View>
        </View>

        {/* Light sheet from under the title (onboarding-style top radii) */}
        <View
          style={{
            flex: 1,
            backgroundColor: SHEET_BG,
            borderTopLeftRadius: 36,
            borderTopRightRadius: 36,
            overflow: "hidden",
            shadowColor: "#000",
            shadowOpacity: 0.12,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: -4 },
            elevation: 12,
          }}
        >
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 24,
              paddingBottom: 28,
              gap: 12,
            }}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 14,
                borderRadius: 20,
                backgroundColor: "#EEF2F8",
                paddingVertical: 16,
                paddingHorizontal: 16,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 4,
                  backgroundColor: BrandColors.electionNavy,
                }}
              />
              <ShieldAlert
                size={22}
                color={BrandColors.electionNavy}
                strokeWidth={2.25}
                style={{ marginTop: 1 }}
              />
              <View style={{ flex: 1, gap: 4, paddingRight: 4 }}>
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 14,
                    color: BrandColors.electionNavy,
                  }}
                >
                  You can only vote once
                </AppText>
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_400Regular",
                    fontSize: 13,
                    lineHeight: 19,
                    color: "#3D4F6F",
                  }}
                >
                  Review your choices carefully. After you submit, you cannot
                  change or undo your ballot.
                </AppText>
              </View>
            </View>

            {rows.map(({ position, candidate }) => (
              <View
                key={position}
                style={{
                  flexDirection: "row",
                  gap: 16,
                  alignItems: "center",
                  paddingVertical: 16,
                  paddingHorizontal: 16,
                  borderRadius: 20,
                  backgroundColor: "#ffffff",
                }}
              >
                <Image
                  source={resolveCandidatePhoto(candidate.photo)}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 18,
                    backgroundColor: "#E6E9F0",
                  }}
                  contentFit="cover"
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_500Medium",
                      fontSize: 13,
                      color: "#5B6475",
                    }}
                  >
                    {position}
                  </AppText>
                  <AppText
                    numberOfLines={2}
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 17,
                      lineHeight: 22,
                      color: "#0F1729",
                    }}
                  >
                    {candidate.name}
                  </AppText>
                </View>
              </View>
            ))}
          </ScrollView>

          <View
            style={{
              paddingHorizontal: 24,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
            }}
          >
            <Pressable
              onPress={() => void submit()}
              style={{
                alignItems: "center",
                borderRadius: 999,
                paddingVertical: 16,
                backgroundColor: BrandColors.electionNavy,
              }}
            >
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  fontSize: 16,
                  color: "#ffffff",
                }}
              >
                Submit ballot
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // Ballot position step
  if (!currentPosition) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator color={BrandColors.electionNavy} />
      </View>
    );
  }

  const step = positionIndex + 1;
  const totalSteps = ballotPositions.length;
  const percentComplete =
    totalSteps > 0 ? Math.round((step / totalSteps) * 100) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <BallotHeader
        title={`Vote For ${currentPosition}`}
        onBack={headerBack}
        insetTop={insets.top}
        step={step}
        totalSteps={totalSteps}
        percentComplete={percentComplete}
      />
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
          gap: 14,
        }}
      >
        {positionCandidates.map((candidate) => (
          <VoteCandidateCard
            key={candidate.id}
            candidate={candidate}
            peers={positionCandidates}
            onVote={() => onVoteFor(candidate.id)}
            onView={() => router.push(`/candidates/${candidate.id}`)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const PROGRESS_ACTIVE = "#E85A3C";

function BallotHeader({
  title,
  onBack,
  insetTop,
  step,
  totalSteps,
  percentComplete,
}: {
  title: string;
  onBack: () => void;
  insetTop: number;
  step?: number;
  totalSteps?: number;
  percentComplete?: number;
}) {
  const { colors } = useThemeColors();
  const showProgress =
    typeof step === "number" &&
    typeof totalSteps === "number" &&
    totalSteps > 0 &&
    typeof percentComplete === "number";

  return (
    <View
      style={{
        paddingTop: insetTop + 8,
        paddingHorizontal: 16,
        paddingBottom: showProgress ? 14 : 12,
        backgroundColor: colors.background,
        gap: 12,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 4,
        }}
      >
        <Pressable
          onPress={onBack}
          hitSlop={{ top: 12, bottom: 12, left: 8, right: 12 }}
          accessibilityLabel="Back"
          style={{
            width: 40,
            height: 40,
            alignItems: "center",
            justifyContent: "center",
            marginLeft: -6,
          }}
        >
          <ChevronLeft size={26} color={colors.foreground} strokeWidth={2.25} />
        </Pressable>
        <AppText
          numberOfLines={1}
          style={{
            flex: 1,
            fontFamily: "PlusJakartaSans_700Bold",
            fontSize: 17,
            color: colors.foreground,
          }}
        >
          {title}
        </AppText>
      </View>

      {showProgress ? (
        <View style={{ gap: 10 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "baseline",
              justifyContent: "space-between",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_500Medium",
                fontSize: 14,
                color: colors.foreground,
              }}
            >
              Step {step} of {totalSteps}
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 14,
                color: colors.foreground,
              }}
            >
              {percentComplete}%{" "}
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_400Regular",
                  fontSize: 14,
                  color: colors.mutedForeground,
                }}
              >
                Complete
              </AppText>
            </AppText>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
            }}
          >
            {Array.from({ length: totalSteps }, (_, i) => {
              const filled = i < step;
              return (
                <View
                  key={`seg-${i}`}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 999,
                    backgroundColor: filled
                      ? PROGRESS_ACTIVE
                      : colors.muted,
                  }}
                />
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}
