import { useMemo, useState } from "react";
import { ICON_STROKE } from "@/constants/icons";
import {
  ImageBackground,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import { useRouter } from "expo-router";
import { ScrollView, TouchableOpacity } from "react-native-gesture-handler";
import { ArrowUpRight, ChevronLeft, GraduationCap } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { PillArrowButton } from "@/components/PillArrowButton";
import {
  ITCA_PROGRAMS,
  type ItcaProgramCode,
} from "@/constants/homeAssociations";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { useBallotStore } from "@/store/ballotStore";

const HERO_RADIUS = 44;
const GRID_PAD = 18;
const GRID_GAP = 14;
const TILE_RADIUS = 28;
const CHIP_SIZE = 28;

const PROGRAM_TILES: Record<
  ItcaProgramCode,
  { bg: string; fg: string; chip: string; chipIcon: string }
> = {
  CS: {
    bg: BrandColors.electionNavy,
    fg: "#ffffff",
    chip: "#ffffff",
    chipIcon: "#0f1729",
  },
  IS: {
    bg: "#F2D6C4",
    fg: "#0f1729",
    chip: "#0f1729",
    chipIcon: "#ffffff",
  },
  TELECOM: {
    bg: "#A8C5D4",
    fg: "#0f1729",
    chip: "#0f1729",
    chipIcon: "#ffffff",
  },
};

/**
 * ITCA program picker — required before casting an ITCA ballot so Results
 * can filter by Computer Science / Information Systems / Telecommunications.
 */
export default function VoteProgramScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const itcaProgram = useBallotStore((s) => s.itcaProgram);
  const setItcaProgram = useBallotStore((s) => s.setItcaProgram);

  const [gridWidth, setGridWidth] = useState(0);
  const [pending, setPending] = useState<ItcaProgramCode | null>(
    (itcaProgram as ItcaProgramCode | null) ?? null,
  );

  const tileSize =
    gridWidth > 0 ? Math.floor((gridWidth - GRID_GAP) / 2) : 0;

  const rows = useMemo(() => {
    const out: (typeof ITCA_PROGRAMS)[number][][] = [];
    for (let i = 0; i < ITCA_PROGRAMS.length; i += 2) {
      out.push(ITCA_PROGRAMS.slice(i, i + 2));
    }
    return out;
  }, []);

  const onGridLayout = (e: LayoutChangeEvent) => {
    setGridWidth(e.nativeEvent.layout.width);
  };

  const onContinue = () => {
    if (!pending) return;
    setItcaProgram(pending);
    router.replace("/vote/ballot");
  };

  return (
    <View style={styles.screen}>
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
              <ChevronLeft size={28} color="#ffffff" strokeWidth={ICON_STROKE} />
            </Pressable>

            <View style={styles.heroTitleRow}>
              <GraduationCap size={17} color="rgba(255,255,255,0.92)" />
              <AppText style={styles.heroEyebrow}>Before you vote · ITCA</AppText>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <AppText style={styles.heroHeadline}>Choose your program</AppText>
            <AppText style={styles.heroSub}>
              Tell us which program you study so results can be filtered by
              Computer Science, Information Systems, or Telecommunications.
            </AppText>
          </View>
        </View>
      </ImageBackground>

      <View style={styles.countBlock}>
        <AppText style={styles.stationCount}>
          {ITCA_PROGRAMS.length} programs
        </AppText>
      </View>

      <ScrollView
        style={styles.gridScroll}
        contentContainerStyle={[
          styles.gridContent,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.grid} onLayout={onGridLayout}>
          {tileSize > 0
            ? rows.map((row) => (
                <View
                  key={row.map((p) => p.code).join("|")}
                  style={styles.gridRow}
                >
                  {row.map((program) => {
                    const tile = PROGRAM_TILES[program.code];
                    const selected = pending === program.code;
                    const fullWidth = row.length === 1;
                    const width = fullWidth ? gridWidth : tileSize;
                    return (
                      <TouchableOpacity
                        key={program.code}
                        activeOpacity={0.88}
                        onPress={() => setPending(program.code)}
                        style={[
                          styles.tile,
                          {
                            width,
                            height: Math.round(tileSize * 0.92),
                            backgroundColor: tile.bg,
                            borderWidth: selected ? 3 : 0,
                            borderColor: selected
                              ? BrandColors.gold
                              : "transparent",
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={program.label}
                      >
                        <View
                          style={[
                            styles.chip,
                            { backgroundColor: tile.chip },
                          ]}
                        >
                          <ArrowUpRight
                            size={14}
                            color={tile.chipIcon}
                            strokeWidth={ICON_STROKE}
                          />
                        </View>
                        <AppText
                          style={[
                            styles.tileCode,
                            { color: tile.fg, fontSize: 28 },
                          ]}
                        >
                          {program.code}
                        </AppText>
                        <AppText
                          style={[styles.tileLabel, { color: tile.fg }]}
                          numberOfLines={2}
                        >
                          {program.label}
                        </AppText>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))
            : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        <PillArrowButton
          label="Continue to ballot"
          backgroundColor={BrandColors.electionNavy}
          onPress={onContinue}
          disabled={!pending}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#F4F5F8",
  },
  hero: {
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
    overflow: "hidden",
  },
  heroImage: {
    borderBottomLeftRadius: HERO_RADIUS,
    borderBottomRightRadius: HERO_RADIUS,
  },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(8, 14, 28, 0.55)",
  },
  heroContent: {
    paddingHorizontal: 20,
    gap: 22,
  },
  heroNav: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    marginLeft: -6,
    padding: 2,
  },
  heroTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroEyebrow: {
    fontFamily: "Manrope_700Bold",
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    color: "rgba(255,255,255,0.92)",
  },
  heroCopy: {
    gap: 10,
    paddingBottom: 4,
  },
  heroHeadline: {
    fontFamily: "Manrope_800ExtraBold",
    fontSize: 32,
    lineHeight: 38,
    color: "#ffffff",
  },
  heroSub: {
    fontFamily: "Manrope_500Medium",
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(255,255,255,0.88)",
    maxWidth: 340,
  },
  countBlock: {
    paddingHorizontal: GRID_PAD,
    paddingTop: 18,
    paddingBottom: 8,
  },
  stationCount: {
    fontFamily: "Manrope_700Bold",
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: "uppercase",
    color: "#8B93A7",
  },
  gridScroll: {
    flex: 1,
  },
  gridContent: {
    paddingHorizontal: GRID_PAD,
  },
  grid: {
    gap: GRID_GAP,
  },
  gridRow: {
    flexDirection: "row",
    gap: GRID_GAP,
  },
  tile: {
    borderRadius: TILE_RADIUS,
    padding: 16,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  chip: {
    position: "absolute",
    top: 12,
    right: 12,
    width: CHIP_SIZE,
    height: CHIP_SIZE,
    borderRadius: CHIP_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  tileCode: {
    fontFamily: "Manrope_800ExtraBold",
    letterSpacing: -0.5,
  },
  tileLabel: {
    fontFamily: "Manrope_600SemiBold",
    fontSize: 13,
    lineHeight: 17,
    marginTop: 4,
    opacity: 0.92,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: "rgba(244,245,248,0.96)",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(15,23,41,0.08)",
  },
});
