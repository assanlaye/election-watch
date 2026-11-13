import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Share,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useAuth, useUser } from "@clerk/expo";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, ChevronLeft, ShieldAlert } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";

import { AppText } from "@/components/AppText";
import { PillArrowButton } from "@/components/PillArrowButton";
import { VoteCandidateCard } from "@/components/VoteCandidateCard";
import { BrandColors } from "@/constants/themeColors";
import { images, resolveCandidatePhoto } from "@/constants/images";
import { POSITIONS, type Candidate, type UserAppData } from "@/data/types";
import {
  fetchPublicAppData,
  fetchVoterEligibility,
  type VoterEligibility,
} from "@/lib/api";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useBallotStore } from "@/store/ballotStore";

export default function VoteBallotScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const { userId, getToken } = useAuth();
  const { user } = useUser();

  const pollingStation = useBallotStore((s) => s.pollingStation);
  const homeUnitCode = useBallotStore((s) => s.homeUnitCode);
  const electionId = useBallotStore((s) => s.electionId);
  const targetElectionType = useBallotStore((s) => s.targetElectionType);
  const eligibleElections = useBallotStore((s) => s.eligibleElections);
  const setElectionId = useBallotStore((s) => s.setElectionId);
  const loadEligibleElections = useBallotStore((s) => s.loadEligibleElections);
  const selections = useBallotStore((s) => s.selections);
  const positionIndex = useBallotStore((s) => s.positionIndex);
  const phase = useBallotStore((s) => s.phase);
  const cast = useBallotStore((s) => s.cast);
  const submitting = useBallotStore((s) => s.submitting);
  const submitError = useBallotStore((s) => s.submitError);
  const selectCandidate = useBallotStore((s) => s.selectCandidate);
  const setPositionIndex = useBallotStore((s) => s.setPositionIndex);
  const goReview = useBallotStore((s) => s.goReview);
  const backToBallot = useBallotStore((s) => s.backToBallot);
  const submit = useBallotStore((s) => s.submit);

  const [ballotData, setBallotData] = useState<UserAppData | null>(null);
  const [eligibility, setEligibility] = useState<VoterEligibility | null>(
    null,
  );
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const candidates: Candidate[] = ballotData?.candidates ?? [];

  const matNumber =
    typeof user?.unsafeMetadata?.matNumber === "string"
      ? String(user.unsafeMetadata.matNumber).replace(/\D/g, "")
      : "";

  const voterKey =
    userId ||
    (matNumber ? `mat:${matNumber}` : "") ||
    user?.primaryEmailAddress?.emailAddress ||
    "";

  useEffect(() => {
    if (homeUnitCode) void loadEligibleElections();
  }, [homeUnitCode, loadEligibleElections]);

  useEffect(() => {
    if (!electionId) {
      setBallotData(null);
      return;
    }
    let cancelled = false;
    void fetchPublicAppData({ electionId })
      .then((res) => {
        if (!cancelled) setBallotData(res.data);
      })
      .catch(() => {
        if (!cancelled) setBallotData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [electionId]);

  useEffect(() => {
    if (!electionId || cast) {
      setEligibility(null);
      return;
    }
    let cancelled = false;
    setEligibilityLoading(true);
    void (async () => {
      try {
        const token = (await getToken()) || "";
        const res = await fetchVoterEligibility({
          electionId,
          accessToken: token,
          matNumber: matNumber || undefined,
        });
        if (!cancelled) setEligibility(res);
      } catch (err) {
        // Don't hard-block ungated races on a transient network error.
        if (!cancelled) {
          const message =
            err instanceof Error
              ? err.message
              : "Could not verify voter registration";
          if (/sign in|401|unauthorized|session/i.test(message)) {
            setEligibility({
              electionId,
              required: true,
              registered: false,
              message: "Sign in is required to vote in this election.",
            });
          } else {
            setEligibility(null);
          }
        }
      } finally {
        if (!cancelled) setEligibilityLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [electionId, cast, getToken, matNumber]);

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

  // Hooks must run unconditionally (before phase early returns).
  const [listHeight, setListHeight] = useState(0);
  const candidateCount = positionCandidates.length;
  const LIST_PAD = 12;
  const CARD_GAP = 10;
  const listBottomPad = Math.max(insets.bottom, 10);

  const cardHeight = useMemo(() => {
    if (listHeight <= 0 || candidateCount === 0) return 260;
    const gaps = CARD_GAP * Math.max(0, candidateCount - 1);
    const available = listHeight - LIST_PAD * 2 - listBottomPad - gaps;
    if (candidateCount <= 2) {
      return Math.max(200, Math.floor(available / candidateCount));
    }
    return Math.min(300, Math.max(220, Math.floor(available / 2.05)));
  }, [listHeight, candidateCount, listBottomPad]);

  const fitsWithoutScroll = candidateCount > 0 && candidateCount <= 2;

  const onListLayout = (e: LayoutChangeEvent) => {
    const h = Math.floor(e.nativeEvent.layout.height);
    setListHeight((prev) => (prev === h ? prev : h));
  };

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
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  };

  const blockedAsUnregistered =
    Boolean(electionId) &&
    !cast &&
    !eligibilityLoading &&
    eligibility?.required === true &&
    eligibility.registered === false;

  if (blockedAsUnregistered) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
          padding: 24,
          gap: 12,
        }}
      >
        <ShieldAlert size={40} color={BrandColors.electionNavy} />
        <AppText
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            fontSize: 18,
            color: colors.foreground,
            textAlign: "center",
          }}
        >
          Not a registered voter
        </AppText>
        <AppText
          style={{
            fontFamily: "PlusJakartaSans_400Regular",
            fontSize: 14,
            lineHeight: 20,
            color: colors.mutedForeground,
            textAlign: "center",
          }}
        >
          {eligibility?.message ||
            "You are signed in with a UTG email, but you are not on the IEC eligible voter list for this election."}
        </AppText>
        <Pressable
          onPress={() => router.replace("/home")}
          style={{ marginTop: 8 }}
        >
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              color: BrandColors.electionNavy,
            }}
          >
            Back to home
          </AppText>
        </Pressable>
      </View>
    );
  }

  // Already cast or no home association (except done) — keep done reachable
  if (!cast && !homeUnitCode && phase !== "done") {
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
          Confirm your home association first.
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
            Back to associations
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
          paddingTop: Math.max(insets.top, 20) + 18,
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
            Ballot cast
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
            Your vote was recorded for the IEC. Public results appear only after
            the commission publishes a release.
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
    // Same glossy navy gradient as the pill arrow disc
    const REVIEW_DISC_TOP = "#3A4F7A";
    const REVIEW_DISC_MID = BrandColors.electionNavy;
    const REVIEW_DISC_BOT = "#0A1224";

    return (
      <LinearGradient
        colors={[REVIEW_DISC_TOP, REVIEW_DISC_MID, REVIEW_DISC_BOT]}
        locations={[0, 0.45, 1]}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.85, y: 1 }}
        style={{ flex: 1 }}
      >
        {/* Title sits on gradient — sheet starts below */}
        <View
          style={{
            paddingTop: Math.max(insets.top, 20) + 18,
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
            {homeUnitCode ? (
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
                Home: {homeUnitCode}
                {ballotData?.electionType
                  ? ` · Ballot: ${ballotData.electionType}`
                  : ""}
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
                  source={resolveCandidatePhoto(candidate.photo, "box")}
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
            {submitError ? (
              <AppText
                style={{
                  marginBottom: 10,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 13,
                  lineHeight: 18,
                  color: "#b91c1c",
                  textAlign: "center",
                }}
              >
                {submitError}
              </AppText>
            ) : (
              <AppText
                style={{
                  marginBottom: 10,
                  fontFamily: "PlusJakartaSans_400Regular",
                  fontSize: 13,
                  lineHeight: 18,
                  color: "#64748b",
                  textAlign: "center",
                }}
              >
                Submits a real ballot to the election server (one per student).
              </AppText>
            )}
            <PillArrowButton
              label={submitting ? "Submitting…" : "Submit ballot"}
              backgroundColor={BrandColors.electionNavy}
              labelColor="#ffffff"
              disabled={submitting || eligibilityLoading}
              onPress={() => {
                const station =
                  ballotData?.pollingStations?.[0]?.name ||
                  pollingStation ||
                  homeUnitCode ||
                  undefined;
                void (async () => {
                  try {
                    const token = await getToken();
                    await submit(voterKey, station ?? undefined, {
                      accessToken: token,
                      matNumber: matNumber || undefined,
                    });
                  } catch (err) {
                    Alert.alert(
                      "Ballot not submitted",
                      err instanceof Error ? err.message : "Try again",
                    );
                  }
                })();
              }}
              centerLabel
            />
          </View>
        </View>
      </LinearGradient>
    );
  }

  // Ballot position step — election already chosen on Home when targetElectionType is set.
  if (!currentPosition) {
    const needsChooser =
      !targetElectionType &&
      !electionId &&
      eligibleElections.length > 1;

    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
          padding: 24,
          gap: 16,
        }}
      >
        {needsChooser ? (
          <>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 18,
                color: colors.foreground,
                textAlign: "center",
              }}
            >
              Choose an election to vote
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 14,
                color: colors.mutedForeground,
                textAlign: "center",
              }}
            >
              You may cast ballots for UTGSU and {homeUnitCode} only.
            </AppText>
            <View style={{ width: "100%", gap: 10, marginTop: 8 }}>
              {eligibleElections.map((el) => (
                <Pressable
                  key={el.id}
                  onPress={() => setElectionId(el.id)}
                  style={{
                    borderRadius: 14,
                    paddingVertical: 14,
                    paddingHorizontal: 16,
                    backgroundColor:
                      electionId === el.id
                        ? BrandColors.electionNavy
                        : colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      color:
                        electionId === el.id ? "#ffffff" : colors.foreground,
                    }}
                  >
                    {el.type || el.title} {el.year}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <ActivityIndicator color={BrandColors.electionNavy} />
        )}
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
        insetTop={insets.top}
        onBack={headerBack}
        step={step}
        totalSteps={totalSteps}
        percentComplete={percentComplete}
      />
      {!targetElectionType && eligibleElections.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingVertical: 10,
            gap: 8,
          }}
        >
          {eligibleElections.map((el) => {
            const active = el.id === electionId;
            return (
              <Pressable
                key={el.id}
                onPress={() => setElectionId(el.id)}
                style={{
                  borderRadius: 999,
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  backgroundColor: active
                    ? BrandColors.electionNavy
                    : colors.muted,
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    fontSize: 13,
                    color: active ? "#ffffff" : colors.foreground,
                  }}
                >
                  {el.type || el.title}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
      <View style={{ flex: 1 }} onLayout={onListLayout}>
        <ScrollView
          style={{ flex: 1 }}
          scrollEnabled={!fitsWithoutScroll}
          showsVerticalScrollIndicator={!fitsWithoutScroll}
          contentContainerStyle={{
            paddingHorizontal: LIST_PAD,
            paddingTop: LIST_PAD,
            paddingBottom: listBottomPad,
            gap: CARD_GAP,
            flexGrow: fitsWithoutScroll ? 1 : undefined,
          }}
        >
          {positionCandidates.map((candidate) => (
            <VoteCandidateCard
              key={candidate.id}
              candidate={candidate}
              peers={positionCandidates}
              height={cardHeight}
              onVote={() => onVoteFor(candidate.id)}
              onView={() => router.push(`/candidates/${candidate.id}`)}
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const PROGRESS_ACTIVE = "#E85A3C";
/** Six dashes for twelve ballot steps — each dash fills half, then full. */
const PROGRESS_SEGMENTS = 6;

function BallotHeader({
  title,
  insetTop,
  onBack,
  step,
  totalSteps,
  percentComplete,
}: {
  title: string;
  insetTop: number;
  onBack?: () => void;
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
        paddingTop: Math.max(insetTop, 20) + 18,
        paddingHorizontal: 16,
        paddingBottom: showProgress ? 14 : 12,
        backgroundColor: colors.background,
        gap: 12,
      }}
    >
      <View
        style={{
          height: 40,
          justifyContent: "center",
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              fontSize: 17,
              color: colors.foreground,
              textAlign: "center",
              paddingHorizontal: 48,
            }}
          >
            {title}
          </AppText>
        </View>
        {onBack ? (
          <Pressable
            onPress={onBack}
            hitSlop={8}
            accessibilityLabel="Back"
            style={({ pressed }) => ({
              alignSelf: "flex-start",
              zIndex: 2,
              opacity: pressed ? 0.92 : 1,
            })}
          >
            <LinearGradient
              colors={["#3A5288", BrandColors.electionNavy, "#0C1835"]}
              locations={[0, 0.45, 1]}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.85, y: 1 }}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.18)",
                shadowColor: "#000",
                shadowOpacity: 0.28,
                shadowRadius: 6,
                shadowOffset: { width: 0, height: 2 },
                elevation: 4,
              }}
            >
              <ArrowLeft size={18} color="#ffffff" strokeWidth={2.4} />
            </LinearGradient>
          </Pressable>
        ) : null}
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
              gap: 6,
            }}
          >
            {Array.from({ length: PROGRESS_SEGMENTS }, (_, i) => {
              // 12 steps → 6 dashes; each vote fills half a dash, next vote completes it.
              const perSeg = totalSteps / PROGRESS_SEGMENTS;
              const start = i * perSeg;
              const fillRatio = Math.min(
                1,
                Math.max(0, step - start) / perSeg,
              );
              return (
                <View
                  key={`seg-${i}`}
                  style={{
                    flex: 1,
                    height: 5,
                    borderRadius: 999,
                    backgroundColor: colors.muted,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      width: `${Math.round(fillRatio * 100)}%`,
                      height: "100%",
                      borderRadius: 999,
                      backgroundColor: PROGRESS_ACTIVE,
                    }}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </View>
  );
}
