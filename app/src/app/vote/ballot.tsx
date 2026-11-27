import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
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
import { useFocusEffect, useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, ChevronLeft, ShieldAlert } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";

import { AppText } from "@/components/AppText";
import { PillArrowButton } from "@/components/PillArrowButton";
import { VoteCandidateCard } from "@/components/VoteCandidateCard";
import { BrandColors } from "@/constants/themeColors";
import { images, resolveCandidatePhoto } from "@/constants/images";
import { type Candidate, type UserAppData } from "@/data/types";
import {
  fetchPublicAppData,
  fetchVoterEligibility,
  type VoterEligibility,
} from "@/lib/api";
import { canCastForElectionType } from "@/lib/electionAccess";
import {
  canonicalizePosition,
  getPositionRank,
  isPositionAllowedForUnion,
  positionsMatch,
} from "@/lib/positions";
import { useIsOnline } from "@/hooks/useIsOnline";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useBallotStore } from "@/store/ballotStore";
import { usePublicStore } from "@/store/publicStore";

function hasSelectionFor(
  map: Record<string, string>,
  position: string,
) {
  return (
    Boolean(map[position]) ||
    Object.keys(map).some((k) => positionsMatch(k, position))
  );
}

export default function VoteBallotScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const isOnline = useIsOnline();
  const { userId, getToken } = useAuth();
  const { user } = useUser();

  const pollingStation = useBallotStore((s) => s.pollingStation);
  const homeUnitCode = useBallotStore((s) => s.homeUnitCode);
  const itcaProgram = useBallotStore((s) => s.itcaProgram);
  const electionId = useBallotStore((s) => s.electionId);
  const targetElectionType = useBallotStore((s) => s.targetElectionType);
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
  const selectedUnion = usePublicStore((s) => s.selectedUnion);

  const [ballotData, setBallotData] = useState<UserAppData | null>(null);
  const [eligibility, setEligibility] = useState<VoterEligibility | null>(
    null,
  );
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const candidates: Candidate[] = useMemo(
    () =>
      (ballotData?.candidates ?? []).filter((c) =>
        isPositionAllowedForUnion(ballotData?.electionType, c.position),
      ),
    [ballotData],
  );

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
  }, [homeUnitCode, targetElectionType, loadEligibleElections]);

  useEffect(() => {
    if (!electionId) {
      setBallotData(null);
      return;
    }

    const target =
      targetElectionType ||
      usePublicStore.getState().selectedUnion ||
      null;

    const accepts = (data: UserAppData | null | undefined) => {
      if (!data?.electionId || data.electionId !== electionId) return false;
      if (!target) return true;
      return (
        String(data.electionType || "").trim().toUpperCase() ===
        target.trim().toUpperCase()
      );
    };

    // Home already downloaded app-data (~19MB with photos). Reuse it so Vote
    // doesn't sit on "Loading ballot…" while the same payload downloads again.
    const cached = usePublicStore.getState().data;
    if (accepts(cached)) {
      setBallotData(cached);
      return;
    }

    let cancelled = false;
    void fetchPublicAppData({
      electionId,
      ...(target ? { type: target } : {}),
    })
      .then((res) => {
        if (cancelled) return;
        if (!accepts(res.data)) {
          setBallotData(null);
          return;
        }
        setBallotData(res.data);
      })
      .catch(() => {
        if (!cancelled) setBallotData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [electionId, targetElectionType]);

  // Clerk's getToken identity changes often — keep it out of effect deps or
  // eligibilityLoading flickers and the Submit button stays disabled.
  const checkEligibility = useEffectEvent(async (id: string) => {
    const token = (await getToken()) || "";
    return fetchVoterEligibility({
      electionId: id,
      accessToken: token,
      matNumber: matNumber || undefined,
    });
  });

  useEffect(() => {
    if (!electionId || cast) {
      setEligibility(null);
      setEligibilityLoading(false);
      return;
    }
    let cancelled = false;
    setEligibilityLoading(true);
    void (async () => {
      try {
        const res = await checkEligibility(electionId);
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
  }, [electionId, cast, matNumber]);

  // Already cast — stay on the receipt, never reopen Review/picker.
  useEffect(() => {
    if (cast && phase !== "done") {
      useBallotStore.getState().showDone();
    }
  }, [cast, phase]);

  // Re-entering Vote must not dump an unfinished ballot onto Review.
  useFocusEffect(
    useCallback(() => {
      const store = useBallotStore.getState();
      if (!store.cast && store.phase === "review") {
        store.backToBallot();
      }
    }, []),
  );

  const electionType = ballotData?.electionType ?? "";
  // Use the positions that actually exist on candidates (DB labels), not only
  // the hardcoded POSITIONS spelling — e.g. "Logistic" vs "Logistics".
  const ballotPositions = useMemo(() => {
    const byPosition = new Map<string, typeof candidates>();
    for (const c of candidates) {
      const pos = c.position?.trim();
      if (!pos) continue;
      if (!isPositionAllowedForUnion(electionType, pos)) continue;
      const key = canonicalizePosition(pos).toLowerCase();
      const list = byPosition.get(key) ?? [];
      list.push(c);
      byPosition.set(key, list);
    }
    const fromCandidates: string[] = [];
    for (const peers of byPosition.values()) {
      // Skip seats that only have unopposed candidates — they are not voted.
      const contested = peers.filter((c) => !c.unopposed);
      if (contested.length === 0) continue;
      const pos = contested[0]?.position?.trim();
      if (pos) fromCandidates.push(pos);
    }
    return fromCandidates.sort(
      (a, b) =>
        getPositionRank(a) - getPositionRank(b) || a.localeCompare(b),
    );
  }, [candidates, electionType]);

  const currentPosition = ballotPositions[positionIndex];
  const positionCandidates = useMemo(() => {
    if (!currentPosition) return [];
    return candidates
      .filter(
        (c) =>
          positionsMatch(c.position, currentPosition) && !c.unopposed,
      )
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
      );
  }, [candidates, currentPosition]);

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
    // Always read fresh store state — stale closures were a source of
    // skipped advances when the ballot remounted mid-vote.
    const store = useBallotStore.getState();
    if (store.cast) return;
    const idx = store.positionIndex;
    const position = ballotPositions[idx];
    if (!position) return;

    selectCandidate(position, candidateId);
    const nextSelections = {
      ...store.selections,
      [position]: candidateId,
    };
    const allChosen =
      ballotPositions.length > 0 &&
      ballotPositions.every((pos) => hasSelectionFor(nextSelections, pos));
    // Only open Review when every contested seat has a choice.
    if (allChosen) {
      goReview();
      return;
    }
    const nextOpen = ballotPositions.findIndex(
      (pos, i) => i > idx && !hasSelectionFor(nextSelections, pos),
    );
    if (nextOpen >= 0) {
      setPositionIndex(nextOpen);
      return;
    }
    if (idx < ballotPositions.length - 1) {
      setPositionIndex(idx + 1);
    }
  };

  // One-shot recover from a remount that snapped to step 1 (~8%) while draft
  // selections still exist. Resume at the first unfinished seat — never jump
  // to Review (that made abandoned drafts look like a finished vote).
  const allowSnapRecoverRef = useRef(true);
  useEffect(() => {
    if (phase !== "ballot" || cast || ballotPositions.length < 2) return;
    if (positionIndex > 0) {
      allowSnapRecoverRef.current = false;
      return;
    }
    if (!allowSnapRecoverRef.current) return;
    if (positionIndex !== 0) return;
    if (!Object.keys(selections).length) return;
    const firstOpen = ballotPositions.findIndex(
      (pos) => !hasSelectionFor(selections, pos),
    );
    if (firstOpen > 0) {
      setPositionIndex(firstOpen);
      allowSnapRecoverRef.current = false;
      return;
    }
    if (firstOpen < 0) {
      // All seats already chosen in the draft — stay on the last seat so the
      // voter can re-confirm or back out; Review opens only from a vote tap.
      setPositionIndex(ballotPositions.length - 1);
      allowSnapRecoverRef.current = false;
    }
  }, [
    ballotPositions,
    cast,
    phase,
    positionIndex,
    selections,
    setPositionIndex,
  ]);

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

  const selectionForPosition = (position: string) => {
    if (selections[position]) return selections[position];
    const hit = Object.entries(selections).find(([pos]) =>
      positionsMatch(pos, position),
    );
    return hit?.[1];
  };

  const voteElectionType =
    ballotData?.electionType || targetElectionType || selectedUnion || "";
  const blockedWrongAssociation =
    !cast &&
    phase !== "done" &&
    Boolean(homeUnitCode) &&
    Boolean(voteElectionType) &&
    !canCastForElectionType(voteElectionType, homeUnitCode);

  if (blockedWrongAssociation) {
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
          Not your association election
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
          You can browse {voteElectionType} candidates and results, but voting
          is only for UTGSU and your home association ({homeUnitCode}).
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
          Can't vote with this account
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
            "Sign in with your @utg.edu.gm email to vote."}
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
          onPress={() =>
            router.replace({ pathname: "/vote", params: { purpose: "vote" } })
          }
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

  // ITCA ballots require a program (virtual polling station) before voting.
  if (
    !cast &&
    phase !== "done" &&
    (voteElectionType || "").toUpperCase() === "ITCA" &&
    !itcaProgram
  ) {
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
          Select your ITCA program first.
        </AppText>
        <Pressable
          onPress={() => router.replace("/vote/program")}
          style={{ marginTop: 16 }}
        >
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              color: BrandColors.electionNavy,
            }}
          >
            Choose program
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

  // Pre-submit review only — cast ballots never reopen this screen.
  if (phase === "review") {
    const rows = ballotPositions
      .map((position) => {
        const id = selectionForPosition(position);
        const candidate = id
          ? candidates.find((c) => c.id === id)
          : undefined;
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
            {ballotData?.electionType || targetElectionType ? (
              <AppText
                numberOfLines={1}
                style={{
                  marginTop: 6,
                  fontFamily: "PlusJakartaSans_500Medium",
                  fontSize: 14,
                  lineHeight: 18,
                  color: "rgba(255,255,255,0.72)",
                }}
              >
                {[
                  ballotData?.electionType || targetElectionType,
                  ballotData?.electionYear
                    ? String(ballotData.electionYear)
                    : null,
                ]
                  .filter(Boolean)
                  .join(" ")}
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
                  source={resolveCandidatePhoto(
                    candidate.photo,
                    "box",
                    candidate.name,
                  )}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 18,
                    backgroundColor: "#E6E9F0",
                  }}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  recyclingKey={candidate.id}
                  transition={0}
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
            <>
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
                ) : null}
                {!isOnline ? (
                  <AppText
                    style={{
                      marginBottom: 10,
                      fontFamily: "PlusJakartaSans_500Medium",
                      fontSize: 13,
                      lineHeight: 18,
                      color: "#b45309",
                      textAlign: "center",
                    }}
                  >
                    Connect to the internet to submit your ballot.
                  </AppText>
                ) : null}
                <PillArrowButton
                  label={
                    submitting
                      ? "Submitting…"
                      : !isOnline
                        ? "You're offline"
                        : "Submit ballot"
                  }
                  backgroundColor={BrandColors.electionNavy}
                  labelColor="#ffffff"
                  disabled={submitting || !isOnline}
                  onPress={() => {
                    if (!isOnline || submitting) return;
                    const missing = ballotPositions.filter((pos) => {
                      if (selections[pos]) return false;
                      return !Object.keys(selections).some((k) =>
                        positionsMatch(k, pos),
                      );
                    });
                    if (missing.length) {
                      Alert.alert(
                        "Ballot incomplete",
                        `You still need to choose: ${missing.join(", ")}`,
                      );
                      return;
                    }
                    // UTGSU uses home association as the virtual polling station.
                    // Do not pass "UTGSU" here — that collapsed all faculty filters.
                    void (async () => {
                      try {
                        const token = await getToken();
                        await submit(voterKey, homeUnitCode ?? undefined, {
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
            </>
          </View>
        </View>
      </LinearGradient>
    );
  }

  // Election comes from Home (union/year). No second chooser screen.
  if (!currentPosition) {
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
        <ActivityIndicator color={BrandColors.electionNavy} />
        <AppText
          style={{
            fontFamily: "PlusJakartaSans_500Medium",
            fontSize: 14,
            color: colors.mutedForeground,
            textAlign: "center",
          }}
        >
          Loading ballot…
        </AppText>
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
        paddingTop: Math.max(insetTop, 8) + 6,
        paddingHorizontal: 16,
        paddingBottom: showProgress ? 10 : 8,
        backgroundColor: colors.background,
        gap: 8,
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
        <View style={{ gap: 6 }}>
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
