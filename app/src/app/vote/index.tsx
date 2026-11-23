import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ScrollView,
  TouchableOpacity,
} from "react-native-gesture-handler";
import { ArrowUpRight, ChevronLeft, MapPin, Search, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useAuth, useUser } from "@clerk/expo";

import { AppText } from "@/components/AppText";
import { PillArrowButton } from "@/components/PillArrowButton";
import { HOME_ASSOCIATIONS } from "@/constants/homeAssociations";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { recordAppSignupWithTokenRetry } from "@/lib/api";
import { canCastForElectionType } from "@/lib/electionAccess";
import {
  homeUnitFromClerkMetadata,
  resolveAndCacheHomeUnit,
  saveHomeUnit,
} from "@/lib/homeUnit";
import { useBallotStore } from "@/store/ballotStore";

/** One tile color per association (order matches HOME_ASSOCIATIONS). */
const ASSOC_TILES = [
  { bg: BrandColors.electionNavy, fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // LSA
  { bg: "#F2D6C4", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // ITCA
  { bg: "#A8C5D4", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // SSA
  { bg: "#D7E4F2", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // SoSHSA
  { bg: "#F07A2A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // AESSA
  { bg: "#2E9E3E", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // ECOMANSA
  { bg: "#7B5EA7", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // AESA
  { bg: "#E8C547", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // EDUSA
  { bg: "#1F8A8A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // JSA
  { bg: "#5B8C5A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // SAPEH
  { bg: "#C45C7A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // UNIGAMSA
  { bg: "#6B4C7A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // UTG-NSA
] as const;

const HERO_RADIUS = 44;
const GRID_PAD = 18;
const GRID_GAP = 14;
const TILE_RADIUS = 28;
const CHIP_SIZE = 28;

/** iOS alert–like spring (snappy, slight overshoot settle). */
const ALERT_SPRING = {
  damping: 18,
  stiffness: 380,
  mass: 0.85,
};

function getAssocTile(code: string) {
  const index = HOME_ASSOCIATIONS.findIndex((a) => a.code === code);
  return ASSOC_TILES[index >= 0 ? index : 0] ?? ASSOC_TILES[0];
}

function acronymFontSize(acronym: string, tileSize: number) {
  const base = tileSize * (acronym.length <= 2 ? 0.28 : acronym.length <= 3 ? 0.22 : 0.18);
  return Math.round(Math.min(34, Math.max(22, base)));
}

/**
 * Virtual polling station picker — matches the reference: curved photo hero,
 * soft search pill, and a generous 2-column colored acronym grid.
 */
export default function VoteStationScreen() {
  const router = useRouter();
  const { purpose } = useLocalSearchParams<{ purpose?: string }>();
  /** setup = right after onboarding (then sign-in); vote = casting without association. */
  const insets = useSafeAreaInsets();
  const cast = useBallotStore((s) => s.cast);
  const reset = useBallotStore((s) => s.reset);
  const setStation = useBallotStore((s) => s.setStation);
  const hydrate = useBallotStore((s) => s.hydrate);
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const targetElectionType = useBallotStore((s) => s.targetElectionType);

  const [gridWidth, setGridWidth] = useState(0);
  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [pendingStation, setPendingStation] = useState<string | null>(null);
  const [modalMounted, setModalMounted] = useState(false);
  const afterCloseRef = useRef<(() => void) | undefined>(undefined);

  const backdrop = useSharedValue(0);
  const cardProgress = useSharedValue(0);

  const tileSize =
    gridWidth > 0 ? Math.floor((gridWidth - GRID_GAP) / 2) : 0;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const all = [...HOME_ASSOCIATIONS];
    if (!q) return all;
    return all.filter(
      (a) =>
        a.code.toLowerCase().includes(q) || a.label.toLowerCase().includes(q),
    );
  }, [query]);

  const stationRows = useMemo(() => {
    const rows: (typeof filtered)[] = [];
    for (let i = 0; i < filtered.length; i += 2) {
      rows.push(filtered.slice(i, i + 2));
    }
    return rows;
  }, [filtered]);

  const showDone = useBallotStore((s) => s.showDone);

  useEffect(() => {
    // Already voted — show the cast receipt, not a re-openable Review.
    if (cast && purpose === "vote") {
      showDone();
      router.replace("/home");
    }
  }, [cast, purpose, router, showDone]);

  // Association is one-time: restore from Clerk/device and skip the chooser.
  const skipChecked = useRef(false);
  useEffect(() => {
    if (skipChecked.current) return;
    let cancelled = false;
    void (async () => {
      const clerkHome = homeUnitFromClerkMetadata(
        user?.unsafeMetadata as Record<string, unknown> | undefined,
      );
      await hydrate(clerkHome);
      if (cancelled) return;
      const home =
        useBallotStore.getState().homeUnitCode ||
        (await resolveAndCacheHomeUnit({ clerkHome }));
      if (cancelled || !home) return;
      skipChecked.current = true;

      if (purpose === "setup") {
        router.replace(isSignedIn ? "/home" : "/sign-in");
        return;
      }
      if (purpose === "vote" || targetElectionType) {
        const target = targetElectionType || "UTGSU";
        if (!canCastForElectionType(target, home)) {
          useBallotStore.getState().setTargetElectionType(null);
          router.replace("/home");
          return;
        }
        router.replace("/vote/ballot");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrate, isSignedIn, purpose, router, targetElectionType, user]);

  const onGridLayout = useCallback((e: LayoutChangeEvent) => {
    const w = Math.floor(e.nativeEvent.layout.width);
    setGridWidth((prev) => (prev === w ? prev : w));
  }, []);

  const openAlert = useCallback(
    (station: string) => {
      setPendingStation(station);
      setModalMounted(true);
      backdrop.value = 0;
      cardProgress.value = 0;
      backdrop.value = withTiming(1, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
      cardProgress.value = withSpring(1, ALERT_SPRING);
    },
    [backdrop, cardProgress],
  );

  const finishClose = useCallback(() => {
    setModalMounted(false);
    setPendingStation(null);
    const after = afterCloseRef.current;
    afterCloseRef.current = undefined;
    after?.();
  }, []);

  const closeAlert = useCallback(
    (after?: () => void) => {
      afterCloseRef.current = after;
      backdrop.value = withTiming(0, {
        duration: 180,
        easing: Easing.in(Easing.cubic),
      });
      cardProgress.value = withTiming(
        0,
        { duration: 160, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (finished) runOnJS(finishClose)();
        },
      );
    },
    [backdrop, cardProgress, finishClose],
  );

  const onCancelConfirm = () => closeAlert();

  const onConfirm = () => {
    if (!pendingStation) return;
    const station = pendingStation;
    closeAlert(() => {
      void (async () => {
        reset();
        // Persist once on device + Clerk profile — never ask again.
        await saveHomeUnit(station, user);
        setStation(station, station);
        if (isSignedIn) {
          try {
            await recordAppSignupWithTokenRetry({
              getToken,
              homeUnit: station,
            });
          } catch {
            // Non-blocking — association still saved on the user.
          }
        }
        // From Vote without association → ballot only if this home may cast that race.
        if (purpose === "vote" || targetElectionType) {
          const target = targetElectionType || "UTGSU";
          if (!canCastForElectionType(target, station)) {
            useBallotStore.getState().setTargetElectionType(null);
            router.replace("/home");
            return;
          }
          // ITCA needs program (CS/IS/TELECOM) before the ballot.
          if (
            target.toUpperCase() === "ITCA" &&
            !useBallotStore.getState().itcaProgram
          ) {
            router.replace("/vote/program");
            return;
          }
          router.replace("/vote/ballot");
          return;
        }
        router.replace("/sign-in");
      })();
    });
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.value,
  }));

  const cardStyle = useAnimatedStyle(() => {
    const t = cardProgress.value;
    return {
      opacity: t,
      transform: [{ scale: 1.12 - 0.12 * t }],
    };
  });

  const pendingAcronym = pendingStation ?? "";

  const pendingTile = getAssocTile(pendingStation ?? HOME_ASSOCIATIONS[0].code);

  return (
    <View style={styles.screen}>
      {/* Hero */}
      <ImageBackground
        source={images.voteHeaderStudents}
        resizeMode="cover"
        style={styles.hero}
        imageStyle={styles.heroImage}
      >
        <View pointerEvents="none" style={styles.heroScrim} />

        <View
          style={[
            styles.heroContent,
            { paddingTop: Math.max(insets.top, 20) + 18, paddingBottom: 32 },
          ]}
        >
          <View style={styles.heroNav}>
            <Pressable
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace("/home");
              }}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 12 }}
              accessibilityLabel="Back"
              style={styles.backBtn}
            >
              <ChevronLeft size={28} color="#ffffff" strokeWidth={2.5} />
            </Pressable>

            <View style={styles.heroTitleRow}>
              <MapPin size={17} color="rgba(255,255,255,0.92)" />
              <AppText style={styles.heroEyebrow}>
                {purpose === "vote"
                  ? "Before you vote"
                  : "Confirm home association"}
              </AppText>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <AppText style={styles.heroHeadline}>
              Choose your association
            </AppText>

            <View style={styles.heroSubRow}>
              <AppText style={styles.heroSubPlain}>Confirm your</AppText>
              <View style={[styles.highlight, { backgroundColor: BrandColors.gold }]}>
                <AppText style={styles.highlightText}>home association</AppText>
              </View>
              <AppText style={styles.heroSubPlain}>You can vote there and in</AppText>
              <View style={[styles.highlight, { backgroundColor: "#9EE0A8" }]}>
                <AppText style={styles.highlightText}>UTGSU only.</AppText>
              </View>
            </View>
          </View>
        </View>
      </ImageBackground>

      {/* Search */}
      <View style={styles.searchBlock}>
        <View
          style={[
            styles.searchPill,
            searchFocused && styles.searchPillFocused,
          ]}
        >
          <Search
            size={18}
            color={searchFocused ? BrandColors.electionNavy : "#8B93A7"}
            strokeWidth={2.25}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search acronym…"
            placeholderTextColor="#8B93A7"
            autoCorrect={false}
            autoCapitalize="characters"
            returnKeyType="search"
            style={styles.searchInput}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityLabel="Clear search"
              style={styles.clearBtn}
            >
              <X size={16} color="#8B93A7" strokeWidth={2.5} />
            </Pressable>
          ) : null}
        </View>

        <AppText style={styles.stationCount}>
          {filtered.length} association{filtered.length === 1 ? "" : "s"}
        </AppText>
      </View>

      {/* Association grid — measured width, explicit rows (no flexWrap) */}
      <ScrollView
        style={styles.gridScroll}
        contentContainerStyle={[
          styles.gridContent,
          { paddingBottom: insets.bottom + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid} onLayout={onGridLayout}>
          {tileSize > 0
            ? stationRows.map((row) => (
                <View
                  key={row.map((a) => a.code).join("|")}
                  style={styles.gridRow}
                >
                  {row.map((assoc) => {
                    const tile = getAssocTile(assoc.code);
                    const fontSize = acronymFontSize(assoc.code, tileSize);

                    return (
                      <TouchableOpacity
                        key={assoc.code}
                        activeOpacity={0.9}
                        onPress={() => openAlert(assoc.code)}
                        accessibilityRole="button"
                        accessibilityLabel={assoc.code}
                        style={{
                          width: tileSize,
                          height: tileSize,
                          borderRadius: TILE_RADIUS,
                          overflow: "hidden",
                        }}
                      >
                        <View
                          pointerEvents="none"
                          style={{
                            position: "absolute",
                            top: 0,
                            right: 0,
                            bottom: 0,
                            left: 0,
                            backgroundColor: tile.bg,
                          }}
                        />

                        <View
                          pointerEvents="none"
                          style={{
                            position: "absolute",
                            top: 12,
                            right: 12,
                            width: CHIP_SIZE,
                            height: CHIP_SIZE,
                            borderRadius: CHIP_SIZE / 2,
                            backgroundColor: tile.chip,
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 2,
                          }}
                        >
                          <ArrowUpRight
                            size={15}
                            color={tile.chipIcon}
                            strokeWidth={2.5}
                          />
                        </View>

                        <View
                          pointerEvents="none"
                          style={{
                            flex: 1,
                            alignItems: "center",
                            justifyContent: "center",
                            paddingHorizontal: 12,
                            zIndex: 1,
                          }}
                        >
                          <AppText
                            numberOfLines={1}
                            adjustsFontSizeToFit
                            minimumFontScale={0.7}
                            style={{
                              fontFamily: "PlusJakartaSans_800ExtraBold",
                              letterSpacing: 0.3,
                              textAlign: "center",
                              width: "100%",
                              color: tile.fg,
                              fontSize,
                              includeFontPadding: false,
                              textAlignVertical: "center",
                            }}
                          >
                            {assoc.code}
                          </AppText>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                  {row.length === 1 ? (
                    <View style={{ width: tileSize, height: tileSize }} />
                  ) : null}
                </View>
              ))
            : null}
        </View>

        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <AppText style={styles.emptyTitle}>No associations found</AppText>
            <AppText style={styles.emptySub}>
              Try another association acronym
            </AppText>
          </View>
        ) : null}
      </ScrollView>

      <Modal
        visible={modalMounted}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={onCancelConfirm}
      >
        <View style={styles.modalRoot}>
          <Animated.View
            pointerEvents="box-none"
            style={[styles.modalBackdrop, backdropStyle]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={onCancelConfirm} />
          </Animated.View>

          <View pointerEvents="box-none" style={styles.modalCenter}>
            <Animated.View style={[cardStyle, { width: "100%" }]}>
              <View style={styles.modalCard}>
                <AppText style={styles.modalTitle}>
                  Confirm home association
                </AppText>
                <AppText style={styles.modalBody}>
                  Confirm your home association is{" "}
                  <AppText style={styles.modalStrong}>
                    {pendingAcronym}
                  </AppText>
                  . You can vote in {pendingAcronym || "it"} and UTGSU only.
                </AppText>

                <View style={styles.modalActions}>
                  <View style={styles.modalBtnSlot}>
                    <Pressable
                      onPress={onCancelConfirm}
                      style={({ pressed }) => ({
                        opacity: pressed ? 0.85 : 1,
                      })}
                    >
                      <View style={[styles.modalBtn, styles.modalBtnCancel]}>
                        <AppText style={styles.modalBtnLabel}>Cancel</AppText>
                      </View>
                    </Pressable>
                  </View>

                  <View style={styles.modalBtnSlot}>
                    <PillArrowButton
                      label="Confirm"
                      backgroundColor={pendingTile.bg}
                      labelColor={pendingTile.fg}
                      onPress={onConfirm}
                      compact
                    />
                  </View>
                </View>
              </View>
            </Animated.View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  hero: {
    width: "100%",
    overflow: "hidden",
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },
  heroImage: {
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },
  heroScrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(8, 14, 32, 0.55)",
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },
  heroContent: {
    width: "100%",
  },
  heroNav: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    paddingRight: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 2,
  },
  heroTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroEyebrow: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 15,
    letterSpacing: 0.9,
    color: "rgba(255,255,255,0.95)",
    textTransform: "uppercase",
  },
  heroCopy: {
    paddingHorizontal: 18,
  },
  heroHeadline: {
    fontFamily: "PlusJakartaSans_800ExtraBold",
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: "#ffffff",
    marginBottom: 10,
  },
  heroSubRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    maxWidth: 340,
    columnGap: 5,
    rowGap: 6,
  },
  heroSubPlain: {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 14,
    lineHeight: 22,
    color: "rgba(255,255,255,0.9)",
  },
  highlight: {
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  highlightText: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 14,
    lineHeight: 20,
    color: "#0f1729",
  },
  searchBlock: {
    paddingHorizontal: GRID_PAD,
    paddingTop: 16,
    paddingBottom: 8,
    backgroundColor: "#FFFFFF",
    gap: 12,
  },
  searchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 980,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 4,
    minHeight: 52,
    backgroundColor: "#EEF0F4",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  searchPillFocused: {
    borderColor: BrandColors.electionNavy,
    backgroundColor: "#F5F6F8",
  },
  searchInput: {
    flex: 1,
    fontFamily: "PlusJakartaSans_500Medium",
    fontSize: 16,
    color: "#0f1729",
    paddingVertical: 10,
    paddingHorizontal: 0,
  },
  clearBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  stationCount: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 12,
    letterSpacing: 0.9,
    color: "#8B93A7",
    textTransform: "uppercase",
  },
  gridScroll: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: GRID_PAD,
    paddingTop: 6,
  },
  grid: {
    width: "100%",
    gap: GRID_GAP,
  },
  gridRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  empty: {
    paddingVertical: 36,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 16,
    color: "#0f1729",
  },
  emptySub: {
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 14,
    color: "#8B93A7",
  },
  modalRoot: {
    flex: 1,
    justifyContent: "center",
  },
  modalBackdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalCenter: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: "center",
    paddingHorizontal: 36,
  },
  modalCard: {
    width: "100%",
    maxWidth: "100%",
    overflow: "hidden",
    borderRadius: 32,
    backgroundColor: "#FFFFFF",
    paddingTop: 26,
    paddingBottom: 18,
    paddingHorizontal: 18,
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
  },
  modalTitle: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 19,
    lineHeight: 24,
    color: "#0f1729",
    textAlign: "center",
  },
  modalBody: {
    marginTop: 12,
    marginBottom: 24,
    fontFamily: "PlusJakartaSans_400Regular",
    fontSize: 15,
    lineHeight: 22,
    color: "#6b7285",
    textAlign: "center",
  },
  modalStrong: {
    fontFamily: "PlusJakartaSans_700Bold",
    fontSize: 15,
    lineHeight: 22,
    color: "#0f1729",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    width: "100%",
    gap: 10,
  },
  modalBtnSlot: {
    flex: 1,
    minWidth: 0,
  },
  modalBtn: {
    height: 48,
    width: "100%",
    borderRadius: 980,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  modalBtnCancel: {
    backgroundColor: "#EEF0F4",
  },
  modalBtnLabel: {
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
    color: "#0f1729",
    textAlign: "center",
    width: "100%",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
});
