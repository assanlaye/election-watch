import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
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

import { AppText } from "@/components/AppText";
import {
  ALL_FACULTIES,
  getFacultyAcronym,
} from "@/constants/faculties";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useBallotStore } from "@/store/ballotStore";

/** iOS alert–like spring (snappy, slight overshoot settle). */
const ALERT_SPRING = {
  damping: 18,
  stiffness: 380,
  mass: 0.85,
};

/**
 * One unique tile color per station (ordered to match ALL_FACULTIES).
 * No two backgrounds share the same color.
 */
const STATION_TILES = [
  { bg: BrandColors.electionNavy, fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // FL
  { bg: "#F2D6C4", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // SITC
  { bg: "#D7E4F2", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // SAS
  { bg: "#F07A2A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // SAES
  { bg: "#2E9E3E", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // SBPA
  { bg: "#7B5EA7", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // SEA
  { bg: "#E8C547", fg: "#0f1729", chip: "#0f1729", chipIcon: "#ffffff" }, // SoE
  { bg: "#1F8A8A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // SJDM
  { bg: "#C45C7A", fg: "#ffffff", chip: "#ffffff", chipIcon: "#0f1729" }, // SMAH
] as const;

/**
 * Modern virtual polling station picker — search + one school per row,
 * Apple-style spring confirm dialog.
 */
export default function VoteStationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const cast = useBallotStore((s) => s.cast);
  const reset = useBallotStore((s) => s.reset);
  const setStation = useBallotStore((s) => s.setStation);
  const showDone = useBallotStore((s) => s.showDone);

  const [query, setQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [pendingStation, setPendingStation] = useState<string | null>(null);
  const [modalMounted, setModalMounted] = useState(false);
  const afterCloseRef = useRef<(() => void) | undefined>(undefined);

  const backdrop = useSharedValue(0);
  const cardProgress = useSharedValue(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [...ALL_FACULTIES];
    return ALL_FACULTIES.filter((faculty) => {
      const acronym = getFacultyAcronym(faculty).toLowerCase();
      return faculty.toLowerCase().includes(q) || acronym.includes(q);
    });
  }, [query]);

  useEffect(() => {
    if (cast) {
      showDone();
      router.replace("/vote/ballot");
    }
  }, [cast, router, showDone]);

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
      reset();
      setStation(station);
      router.push("/vote/ballot");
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

  const pendingAcronym = pendingStation
    ? getFacultyAcronym(pendingStation)
    : "";

  const pendingTileIndex = pendingStation
    ? ALL_FACULTIES.indexOf(pendingStation as (typeof ALL_FACULTIES)[number])
    : -1;
  const pendingTile =
    STATION_TILES[pendingTileIndex >= 0 ? pendingTileIndex : 0] ??
    STATION_TILES[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Hero header */}
      <View
        style={{
          width: "100%",
          overflow: "hidden",
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
        }}
      >
        <Image
          source={images.voteHeaderStudents}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          contentPosition="center"
        />
        <View
          pointerEvents="none"
          style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: "rgba(8, 14, 32, 0.55)",
          }}
        />

        <View
          style={{
            paddingTop: insets.top + 4,
            paddingBottom: 36,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 2,
              marginBottom: 18,
              paddingRight: 16,
            }}
          >
            <Pressable
              onPress={() => router.back()}
              hitSlop={{ top: 12, bottom: 12, left: 8, right: 12 }}
              accessibilityLabel="Back"
              style={{
                width: 44,
                height: 44,
                alignItems: "center",
                justifyContent: "center",
                marginLeft: 2,
              }}
            >
              <ChevronLeft size={28} color="#ffffff" strokeWidth={2.5} />
            </Pressable>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              <MapPin size={18} color="rgba(255,255,255,0.9)" />
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  fontSize: 16,
                  letterSpacing: 0.8,
                  color: "rgba(255,255,255,0.95)",
                  textTransform: "uppercase",
                }}
              >
                Virtual ballot
              </AppText>
            </View>
          </View>

          <View style={{ paddingHorizontal: 16 }}>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_800ExtraBold",
                fontSize: 26,
                lineHeight: 32,
                letterSpacing: -0.5,
                color: "#ffffff",
                marginBottom: 8,
              }}
            >
              Choose your polling station
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 14,
                lineHeight: 22,
                color: "rgba(255,255,255,0.88)",
                maxWidth: 340,
                marginBottom: 8,
              }}
            >
              Choose the{" "}
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  fontSize: 14,
                  lineHeight: 22,
                  color: "#0f1729",
                  backgroundColor: BrandColors.gold,
                }}
              >
                school you study at
              </AppText>
              . This will be your polling station.
            </AppText>
          </View>
        </View>
      </View>

      {/* Sticky search */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 14,
          paddingBottom: 10,
          backgroundColor: colors.background,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.border,
          gap: 10,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            borderRadius: 980,
            paddingLeft: 16,
            paddingRight: 8,
            paddingVertical: 6,
            minHeight: 52,
            backgroundColor: colors.muted,
            borderWidth: 1.5,
            borderColor: searchFocused
              ? BrandColors.electionNavy
              : "transparent",
          }}
        >
          <Search
            size={18}
            color={
              searchFocused ? BrandColors.electionNavy : colors.mutedForeground
            }
            strokeWidth={2.25}
          />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="Search acronym…"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect={false}
            autoCapitalize="characters"
            returnKeyType="search"
            style={{
              flex: 1,
              fontFamily: "PlusJakartaSans_500Medium",
              fontSize: 16,
              color: colors.foreground,
              paddingVertical: 10,
              paddingHorizontal: 0,
            }}
          />
          {query.length > 0 ? (
            <Pressable
              onPress={() => setQuery("")}
              hitSlop={8}
              accessibilityLabel="Clear search"
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.card,
              }}
            >
              <X size={16} color={colors.mutedForeground} strokeWidth={2.5} />
            </Pressable>
          ) : null}
        </View>

        <AppText
          style={{
            fontFamily: "PlusJakartaSans_600SemiBold",
            fontSize: 12,
            letterSpacing: 0.8,
            color: colors.mutedForeground,
            textTransform: "uppercase",
          }}
        >
          {filtered.length} station{filtered.length === 1 ? "" : "s"}
        </AppText>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: insets.bottom + 28,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            justifyContent: "space-between",
            rowGap: 12,
          }}
        >
          {filtered.map((faculty) => {
            const acronym = getFacultyAcronym(faculty);
            const originalIndex = ALL_FACULTIES.indexOf(
              faculty as (typeof ALL_FACULTIES)[number],
            );
            const tile =
              STATION_TILES[
                originalIndex >= 0 ? originalIndex : 0
              ] ?? STATION_TILES[0];
            return (
              <Pressable
                key={faculty}
                onPress={() => openAlert(faculty)}
                accessibilityRole="button"
                accessibilityLabel={`${acronym}, ${faculty}`}
                style={({ pressed }) => ({
                  width: "48%",
                  aspectRatio: 1,
                  borderRadius: 28,
                  backgroundColor: tile.bg,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.9 : 1,
                  transform: [{ scale: pressed ? 0.97 : 1 }],
                })}
              >
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    top: 12,
                    right: 12,
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: tile.chip,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ArrowUpRight
                    size={15}
                    color={tile.chipIcon}
                    strokeWidth={2.5}
                  />
                </View>

                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_800ExtraBold",
                    fontSize: 22,
                    letterSpacing: 0.4,
                    color: tile.fg,
                  }}
                >
                  {acronym}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {filtered.length === 0 ? (
          <View
            style={{
              paddingVertical: 36,
              alignItems: "center",
              gap: 6,
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 16,
                color: colors.foreground,
              }}
            >
              No stations found
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 14,
                color: colors.mutedForeground,
              }}
            >
              Try another school name or acronym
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
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Animated.View
            pointerEvents="box-none"
            style={[
              {
                ...StyleSheet.absoluteFillObject,
                backgroundColor: "rgba(0,0,0,0.4)",
              },
              backdropStyle,
            ]}
          >
            <Pressable style={{ flex: 1 }} onPress={onCancelConfirm} />
          </Animated.View>

          <View
            pointerEvents="box-none"
            style={{
              ...StyleSheet.absoluteFillObject,
              justifyContent: "center",
              paddingHorizontal: 36,
            }}
          >
            <Animated.View style={cardStyle}>
              <Pressable
                onPress={(e) => e.stopPropagation()}
                style={{
                  borderRadius: 28,
                  backgroundColor: colors.card,
                  paddingTop: 24,
                  paddingBottom: 20,
                  paddingHorizontal: 20,
                  shadowColor: "#000",
                  shadowOpacity: 0.28,
                  shadowRadius: 24,
                  shadowOffset: { width: 0, height: 12 },
                  elevation: 16,
                }}
              >
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 17,
                    color: colors.foreground,
                    textAlign: "center",
                  }}
                >
                  Confirm polling station
                </AppText>
                <AppText
                  style={{
                    marginTop: 8,
                    marginBottom: 22,
                    fontFamily: "PlusJakartaSans_400Regular",
                    fontSize: 13,
                    lineHeight: 18,
                    color: colors.mutedForeground,
                    textAlign: "center",
                    paddingHorizontal: 4,
                  }}
                >
                  Confirm your polling station is{" "}
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 13,
                      color: colors.foreground,
                    }}
                  >
                    {pendingAcronym}
                  </AppText>
                  {pendingStation ? `\n${pendingStation}` : ""}?
                </AppText>

                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Pressable
                    onPress={onCancelConfirm}
                    style={({ pressed }) => ({
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: 14,
                      borderRadius: 980,
                      backgroundColor: colors.muted,
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <AppText
                      style={{
                        fontFamily: "PlusJakartaSans_600SemiBold",
                        fontSize: 16,
                        color: colors.foreground,
                      }}
                    >
                      Cancel
                    </AppText>
                  </Pressable>
                  <Pressable
                    onPress={onConfirm}
                    style={({ pressed }) => ({
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: 14,
                      borderRadius: 980,
                      backgroundColor: pendingTile.bg,
                      opacity: pressed ? 0.9 : 1,
                    })}
                  >
                    <AppText
                      style={{
                        fontFamily: "PlusJakartaSans_600SemiBold",
                        fontSize: 16,
                        color: pendingTile.fg,
                      }}
                    >
                      Confirm
                    </AppText>
                  </Pressable>
                </View>
              </Pressable>
            </Animated.View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
