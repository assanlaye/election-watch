import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft, ChevronRight, MapPin, Search } from "lucide-react-native";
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

/** Native pixel size of vote-header-students.jpg — keeps full image uncropped. */
const HEADER_IMAGE_ASPECT = 1024 / 322;

/** iOS alert–like spring (snappy, slight overshoot settle). */
const ALERT_SPRING = {
  damping: 18,
  stiffness: 380,
  mass: 0.85,
};

/**
 * Modern virtual polling station picker — search + one school per row,
 * Apple-style spring confirm dialog.
 */
export default function VoteStationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useThemeColors();
  const cast = useBallotStore((s) => s.cast);
  const reset = useBallotStore((s) => s.reset);
  const setStation = useBallotStore((s) => s.setStation);
  const showDone = useBallotStore((s) => s.showDone);

  const [query, setQuery] = useState("");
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

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Hero header — full uncropped image */}
      <View
        style={{
          width: "100%",
          aspectRatio: HEADER_IMAGE_ASPECT,
          justifyContent: "flex-end",
          overflow: "hidden",
        }}
      >
        <Image
          source={images.voteHeaderStudents}
          style={StyleSheet.absoluteFillObject}
          resizeMode="contain"
        />
        <View
          pointerEvents="none"
          style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: "rgba(10, 18, 40, 0.58)",
          }}
        />

        <View
          style={{
            paddingTop: insets.top + 6,
            paddingBottom: 22,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              marginBottom: 16,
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
                gap: 8,
              }}
            >
              <MapPin size={22} color="rgba(255,255,255,0.95)" />
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  fontSize: 20,
                  letterSpacing: 0.4,
                  color: "#ffffff",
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
                fontSize: 28,
                letterSpacing: -0.6,
                color: "#ffffff",
                marginBottom: 8,
              }}
            >
              Choose your{"\n"}polling station
            </AppText>
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_400Regular",
                fontSize: 14,
                lineHeight: 20,
                color: "rgba(255,255,255,0.88)",
                maxWidth: 320,
              }}
            >
              Choose the school you study at. This will be your polling station.
            </AppText>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 18,
          paddingBottom: insets.bottom + 28,
          gap: 14,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {/* Search */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
            borderRadius: 16,
            paddingHorizontal: 14,
            paddingVertical: 12,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Search size={18} color={colors.mutedForeground} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search school or acronym…"
            placeholderTextColor={colors.mutedForeground}
            autoCorrect={false}
            autoCapitalize="none"
            style={{
              flex: 1,
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 15,
              color: colors.foreground,
              padding: 0,
            }}
          />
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

        <View style={{ gap: 10 }}>
          {filtered.map((faculty) => {
            const acronym = getFacultyAcronym(faculty);
            return (
              <Pressable
                key={faculty}
                onPress={() => openAlert(faculty)}
                accessibilityRole="button"
                accessibilityLabel={faculty}
                style={({ pressed }) => ({
                  width: "100%",
                  borderRadius: 18,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: pressed
                    ? BrandColors.electionNavy
                    : colors.border,
                  paddingVertical: 14,
                  paddingHorizontal: 14,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 14,
                  opacity: pressed ? 0.92 : 1,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                })}
              >
                <View
                  style={{
                    width: 52,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_800ExtraBold",
                      fontSize: 15,
                      color: isDark ? BrandColors.info : BrandColors.electionNavy,
                      letterSpacing: 0.3,
                    }}
                  >
                    {acronym}
                  </AppText>
                </View>

                <AppText
                  numberOfLines={2}
                  style={{
                    flex: 1,
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    fontSize: 13,
                    lineHeight: 17,
                    color: colors.foreground,
                  }}
                >
                  {faculty}
                </AppText>

                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: colors.muted,
                  }}
                >
                  <ChevronRight
                    size={18}
                    color={colors.mutedForeground}
                    strokeWidth={2.25}
                  />
                </View>
              </Pressable>
            );
          })}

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
        </View>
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
                      backgroundColor: BrandColors.electionNavy,
                      opacity: pressed ? 0.9 : 1,
                    })}
                  >
                    <AppText
                      style={{
                        fontFamily: "PlusJakartaSans_600SemiBold",
                        fontSize: 16,
                        color: "#ffffff",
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
