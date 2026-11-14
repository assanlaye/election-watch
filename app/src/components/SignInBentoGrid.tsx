import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Sign-in bento — matches `assets/images/hero-section.png`:
 *
 *   [ short ] [  TALL HERO  ] [ short ]
 *   [  tall ] [    short    ] [  tall ]
 *
 * Side columns narrower; center wider. Mild top/side bleed so tiles
 * clip under the status bar without destroying faces.
 */
const GAP = 7;
const RADIUS = 16;
const SIDE_BLEED = 14;

/** Shared with sign-in form so logo/fields sit in the frost band. */
export function signInBentoVisibleHeight(winH: number) {
  return Math.round(Math.min(Math.max(winH * 0.42, 240), 320));
}

/** Order matches the hero-section collage. */
const PHOTOS = {
  /** Top-left — Ousman A. Baldeh */
  topLeft: require("../../assets/candidates_profiles/coalition/profile_ousman_A_baldeh_coalition.jpg"),
  /** Center hero — Fatou Darboe, tallest tile */
  hero: require("../../assets/candidates_profiles/alliance/profile_fatou_darboe_alliance.jpeg"),
  /** Top-right — Cherno M.B. Jallow (far right) */
  topRight: require("../../assets/candidates_profiles/coalition/profile_cherno_m_b_jallow_coaliton.jpeg"),
  /** Bottom-left — Nyima Sanyang */
  bottomLeft: require("../../assets/candidates_profiles/alliance/profile_nyima_sanyang_alliance.jpeg"),
  /** Bottom-center (sits under logo) — Musa Badjie */
  bottomCenter: require("../../assets/candidates_profiles/coalition/profile_musa_badjie_coalition.jpeg"),
  /** Bottom-right — Ismaila (red tie) */
  bottomRight: require("../../assets/candidates_profiles/alliance/profile_ismaila_fadera_alliance.jpeg"),
} as const;

function Tile({
  source,
  style,
}: {
  source: (typeof PHOTOS)[keyof typeof PHOTOS];
  style: { width?: number | string; height: number; flex?: number };
}) {
  return (
    <View style={[styles.tile, style]}>
      <Image
        source={source}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
        contentPosition="top"
        transition={0}
        cachePolicy="memory-disk"
      />
    </View>
  );
}

export function SignInBentoGrid() {
  const { width: winW, height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const L = useMemo(() => {
    // How much of the tall tiles hide under the status bar
    const topCrop = Math.round(Math.min(Math.max(insets.top * 0.55, 10), 22));
    // Visible collage band (logo/form sit over the frost below)
    const visibleH = signInBentoVisibleHeight(winH);

    /*
      Reference proportions (column stacks, before crop):
      - Sides: short ~38% / tall ~62% of column
      - Center: hero ~58% / short ~42% of column
      Column height = visibleH + topCrop so after translateY(-topCrop)
      the short tops still show a useful face band.
    */
    const colH = visibleH + topCrop;
    const sideTop = Math.round(colH * 0.36);
    const sideBottom = colH - GAP - sideTop;
    const centerTop = Math.round(colH * 0.56); // tall hero
    const centerBottom = colH - GAP - centerTop;

    return {
      topCrop,
      visibleH,
      colH,
      sideTop,
      sideBottom,
      centerTop,
      centerBottom,
      gridW: winW + SIDE_BLEED * 2,
    };
  }, [winW, winH, insets.top]);

  const frostH = Math.round(L.visibleH * 0.5);

  return (
    <View style={[styles.viewport, { width: winW, height: L.visibleH }]}>
      <View
        style={[
          styles.grid,
          {
            width: L.gridW,
            height: L.colH,
            transform: [
              { translateX: -SIDE_BLEED },
              { translateY: -L.topCrop },
            ],
          },
        ]}
        pointerEvents="none"
      >
        {/* Left — short over tall */}
        <View style={[styles.col, { flex: 1 }]}>
          <Tile source={PHOTOS.topLeft} style={{ height: L.sideTop }} />
          <Tile source={PHOTOS.bottomLeft} style={{ height: L.sideBottom }} />
        </View>

        {/* Center — tall hero over short */}
        <View style={[styles.col, { flex: 1.35 }]}>
          <Tile source={PHOTOS.hero} style={{ height: L.centerTop }} />
          <Tile
            source={PHOTOS.bottomCenter}
            style={{ height: L.centerBottom }}
          />
        </View>

        {/* Right — short over tall */}
        <View style={[styles.col, { flex: 1 }]}>
          <Tile source={PHOTOS.topRight} style={{ height: L.sideTop }} />
          <Tile
            source={PHOTOS.bottomRight}
            style={{ height: L.sideBottom }}
          />
        </View>
      </View>

      <LinearGradient
        pointerEvents="none"
        colors={[
          "rgba(255,255,255,0)",
          "rgba(255,255,255,0.25)",
          "rgba(255,255,255,0.75)",
          "#ffffff",
        ]}
        locations={[0, 0.28, 0.68, 1]}
        style={[styles.frost, { height: frostH }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    overflow: "hidden",
    backgroundColor: "#ffffff",
  },
  grid: {
    flexDirection: "row",
    gap: GAP,
  },
  col: {
    gap: GAP,
  },
  tile: {
    width: "100%",
    borderRadius: RADIUS,
    overflow: "hidden",
    backgroundColor: "#c5cdd8",
  },
  frost: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
});
