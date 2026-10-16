import { useMemo } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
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

    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <BallotHeader
          title="Review your ballot"
          onBack={headerBack}
          insetTop={insets.top}
        />
        <ScrollView
          contentContainerStyle={{
            padding: 16,
            paddingBottom: insets.bottom + 120,
            gap: 12,
          }}
        >
          <View
            style={{
              borderRadius: 16,
              backgroundColor: "#FEF3C7",
              borderWidth: 1,
              borderColor: "#F59E0B",
              padding: 14,
              gap: 6,
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 14,
                color: "#92400E",
              }}
            >
              You can only vote once
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 13,
                lineHeight: 19,
                color: "#92400E",
              }}
            >
              Review your choices carefully. After you submit, you cannot change
              or undo your ballot.
            </AppText>
          </View>

          {pollingStation ? (
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_500Medium",
                fontSize: 13,
                color: colors.mutedForeground,
              }}
            >
              Station: {pollingStation}
            </AppText>
          ) : null}

          {rows.map(({ position, candidate }) => (
            <View
              key={position}
              style={{
                flexDirection: "row",
                gap: 12,
                alignItems: "center",
                padding: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <Image
                source={resolveCandidatePhoto(candidate.photo)}
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  backgroundColor: colors.muted,
                }}
                contentFit="cover"
              />
              <View style={{ flex: 1 }}>
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
                    fontSize: 12,
                    color: colors.mutedForeground,
                  }}
                >
                  {position}
                </AppText>
                <AppText
                  numberOfLines={1}
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 15,
                    color: colors.foreground,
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
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            padding: 16,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
            backgroundColor: colors.card,
            borderTopWidth: 1,
            borderTopColor: colors.border,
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

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <BallotHeader
        title={`Vote For ${currentPosition}`}
        onBack={headerBack}
        insetTop={insets.top}
        subtitle={`${positionIndex + 1} of ${ballotPositions.length}`}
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

function BallotHeader({
  title,
  subtitle,
  onBack,
  insetTop,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  insetTop: number;
}) {
  const { colors } = useThemeColors();
  return (
    <View
      style={{
        paddingTop: insetTop + 8,
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
        backgroundColor: colors.card,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
      }}
    >
      <Pressable
        onPress={onBack}
        hitSlop={10}
        accessibilityLabel="Back"
        style={{
          width: 40,
          height: 40,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ChevronLeft size={24} color={colors.foreground} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <AppText
          numberOfLines={1}
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            fontSize: 17,
            color: colors.foreground,
          }}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 12,
              color: colors.mutedForeground,
            }}
          >
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
