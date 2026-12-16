import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { ICON_STROKE } from "@/constants/icons";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowRight } from "lucide-react-native";

import { AppText } from "@/components/AppText";

type Props = {
  label: string;
  backgroundColor: string;
  labelColor?: string;
  onPress: () => void;
  disabled?: boolean;
  /** Tighter padding + smaller disc for narrow slots (e.g. modal Confirm). */
  compact?: boolean;
  /** Center the label in the pill (disc stays on the right). */
  centerLabel?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

function parseHex(hex: string | null | undefined): [number, number, number] {
  const n = String(hex || "#0f1729")
    .replace("#", "")
    .trim();
  const full =
    n.length === 3
      ? n
          .split("")
          .map((c) => c + c)
          .join("")
      : n.padEnd(6, "0").slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

function toHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
    .join("")}`;
}

function mix(hex: string, other: string, t: number) {
  const a = parseHex(hex);
  const b = parseHex(other);
  return toHex(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  );
}

function luminance(hex: string) {
  const [r, g, b] = parseHex(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

/** Disc gradient that stays tonal to the pill color (glossy 3D arrow circle). */
function discGradient(bg: string): [string, string, string] {
  const light = luminance(bg) > 0.62;
  if (light) {
    return [mix(bg, "#000000", 0.12), mix(bg, "#000000", 0.22), mix(bg, "#000000", 0.38)];
  }
  return [mix(bg, "#ffffff", 0.32), bg, mix(bg, "#000000", 0.38)];
}

/**
 * Continue-style pill CTA: label left, glossy arrow disc right.
 * Colors come from the caller (station tile, navy, etc.).
 */
export function PillArrowButton({
  label,
  backgroundColor,
  labelColor = "#ffffff",
  onPress,
  disabled = false,
  compact = false,
  centerLabel = false,
  style,
  accessibilityLabel,
}: Props) {
  const [top, mid, bot] = discGradient(backgroundColor);
  const arrowColor = luminance(mid) > 0.55 ? "#0f1729" : "#ffffff";
  const discSize = compact ? 36 : 44;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      // Avoid style-as-function: remounts LinearGradient every press frame on web
      // and made the submit disc look like it was flickering.
      style={[styles.hit, style, disabled ? styles.disabled : null]}
    >
      <View
        style={[
          styles.face,
          { backgroundColor },
          compact ? styles.faceCompact : null,
          centerLabel ? styles.faceCentered : null,
        ]}
      >
        <AppText
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
          style={[
            styles.label,
            { color: labelColor },
            compact ? styles.labelCompact : null,
            centerLabel ? styles.labelCentered : null,
          ]}
        >
          {label}
        </AppText>
        <LinearGradient
          colors={[top, mid, bot]}
          locations={[0, 0.45, 1]}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={[
            styles.disc,
            {
              width: discSize,
              height: discSize,
              borderRadius: discSize / 2,
            },
            centerLabel ? styles.discCentered : null,
          ]}
        >
          <ArrowRight
            size={compact ? 16 : 18}
            color={arrowColor}
            strokeWidth={ICON_STROKE}
          />
        </LinearGradient>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hit: {
    borderRadius: 999,
  },
  disabled: {
    opacity: 0.7,
  },
  face: {
    height: 52,
    width: "100%",
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 20,
    paddingRight: 4,
  },
  faceCompact: {
    height: 48,
    paddingLeft: 12,
    paddingRight: 3,
  },
  faceCentered: {
    justifyContent: "center",
    paddingLeft: 4,
  },
  label: {
    flexShrink: 1,
    flexGrow: 1,
    minWidth: 0,
    fontFamily: "Manrope_700Bold",
    fontSize: 15,
    lineHeight: 20,
    textAlign: "left",
    includeFontPadding: false,
    paddingRight: 6,
  },
  labelCompact: {
    fontSize: 14,
    lineHeight: 18,
    paddingRight: 4,
  },
  labelCentered: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    paddingRight: 0,
    zIndex: 0,
  },
  disc: {
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  discCentered: {
    marginLeft: "auto",
    zIndex: 1,
  },
});
