import { useMemo } from "react";
import {
  Image,
  StyleSheet,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Green “New Arrivals” bento — professional read of the reference:
 *
 * 1. Six rounded tiles, 3 columns, tight white gutters
 * 2. Side columns NARROWER; center WIDER
 * 3. Collage bleeds off TOP + LEFT/RIGHT — tiles are intentionally cut
 *    by the screen edge (status bar sits ON TOP of the photos)
 * 4. Sides: short over tall, tops clipped
 * 5. Center: tall hero also clipped at the top (same crop as sides), short below
 * 6. Side bottoms hang slightly past the center floor
 *
 * Photos use RN Image + static requires (expo-image often blank on Expo Go).
 */
const GAP = 8;
const RADIUS = 20;
const SIDE_BLEED = 16; // cut off left/right outer edges

/** Static requires so Metro always packs these for Expo Go. */
const BENTO_PHOTOS = {
  "fatou k. sanyang": require("../../assets/candidates_profiles/alliance/profile_fatou_k_sanyang_alliance.jpeg"),
  "musa badjie": require("../../assets/candidates_profiles/coalition/profile_musa_badjie_coalition.jpeg"),
  "assiatou jallow": require("../../assets/candidates_profiles/coalition/profile_assiatou_jallow_coalition.jpeg"),
  "ismaila fadera": require("../../assets/candidates_profiles/alliance/profile_ismaila_fadera_alliance.jpeg"),
  "vivian mendy": require("../../assets/candidates_profiles/alliance/profile_vivian_alliance.jpeg"),
  "ousman a. baldeh": require("../../assets/candidates_profiles/coalition/profile_ousman_A_baldeh_coalition.jpg"),
} as const;

const TILES = Object.keys(BENTO_PHOTOS) as (keyof typeof BENTO_PHOTOS)[];

function Tile({
  name,
  height,
}: {
  name: keyof typeof BENTO_PHOTOS;
  height: number;
}) {
  if (height <= 0) return null;
  return (
    <View style={[styles.tile, { height }]}>
      <Image
        source={BENTO_PHOTOS[name] as ImageSourcePropType}
        style={styles.tileImage}
        resizeMode="cover"
      />
    </View>
  );
}

export function SignInBentoGrid() {
  const { width: winW, height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const L = useMemo(() => {
    const width = winW + SIDE_BLEED * 2;
    // Base band — center bottom tile is taller, so the band grows and
    // pushes the sign-in copy further down.
    const baseH = Math.round(Math.min(Math.max(winH * 0.52, 300), 390));
    const topCrop = Math.max(insets.top, 20) + 24;

    // Sides: short / tall — top tile starts in the cropped region
    const sideTop = Math.round(topCrop + baseH * 0.28);
    const sideBottom = Math.round(baseH * 0.58);

    // Center: hero cut at top; second tile taller to shove content down
    const centerTop = Math.round(topCrop + baseH * 0.44);
    const centerBottom = Math.round(baseH * 0.62);

    // Viewport = tallest column floor (center wins with the larger bottom tile)
    const sideFloor = sideTop + GAP + sideBottom - topCrop;
    const centerFloor = centerTop + GAP + centerBottom - topCrop;
    const visibleH = Math.max(sideFloor, centerFloor);
    const totalH = visibleH + topCrop;

    return {
      width,
      totalH,
      visibleH,
      topCrop,
      sideTop,
      sideBottom,
      centerTop,
      centerBottom,
    };
  }, [winW, winH, insets.top]);

  // Tall frost so centered “Sign in to vote” copy sits on readable white
  const frostH = Math.round(L.visibleH * 0.78);

  return (
    <View style={[styles.viewport, { width: winW, height: L.visibleH }]}>
      <View
        style={[
          styles.grid,
          {
            width: L.width,
            height: L.totalH,
            transform: [
              { translateX: -SIDE_BLEED },
              { translateY: -L.topCrop },
            ],
          },
        ]}
        pointerEvents="none"
      >
        {/* Left — narrow, cropped at top + left edge */}
        <View style={[styles.col, { flex: 1 }]}>
          <Tile name={TILES[0]} height={L.sideTop} />
          <Tile name={TILES[1]} height={L.sideBottom} />
        </View>

        {/* Center — wider, hero also cut at the top */}
        <View style={[styles.col, { flex: 1.4 }]}>
          <Tile name={TILES[2]} height={L.centerTop} />
          <Tile name={TILES[3]} height={L.centerBottom} />
        </View>

        {/* Right — narrow, cropped at top + right edge */}
        <View style={[styles.col, { flex: 1 }]}>
          <Tile name={TILES[4]} height={L.sideTop} />
          <Tile name={TILES[5]} height={L.sideBottom} />
        </View>
      </View>

      {/* White frost — starts higher so form copy stays readable */}
      <LinearGradient
        pointerEvents="none"
        colors={[
          "rgba(255,255,255,0)",
          "rgba(255,255,255,0.45)",
          "rgba(255,255,255,0.88)",
          "rgba(255,255,255,0.98)",
          "#ffffff",
        ]}
        locations={[0, 0.22, 0.48, 0.72, 1]}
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
    backgroundColor: "#dde3ec",
  },
  tileImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: "100%",
    height: "100%",
  },
  frost: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
});
