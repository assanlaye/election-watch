import Svg, { Circle, Ellipse, Rect } from "react-native-svg";

import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";

type IllustProps = {
  width?: number;
  height?: number;
};

export function TrackResultsIllustration({
  width = 280,
  height = 245,
}: IllustProps) {
  const { colors } = useThemeColors();
  return (
    <Svg width={width} height={height} viewBox="0 0 320 280" fill="none">
      <Rect
        x="95"
        y="30"
        width="130"
        height="210"
        rx="16"
        stroke={colors.border}
        strokeWidth="3"
        fill={colors.card}
      />
      <Rect x="140" y="38" width="40" height="6" rx="3" fill={colors.muted} />
      <Rect
        x="110"
        y="60"
        width="100"
        height="14"
        rx="3"
        fill={BrandColors.electionNavy}
        opacity={0.15}
      />
      <Rect
        x="116"
        y="64"
        width="50"
        height="6"
        rx="2"
        fill={BrandColors.electionNavy}
      />
      <Rect
        x="110"
        y="85"
        width="100"
        height="30"
        rx="6"
        fill={colors.muted}
        opacity={0.5}
      />
      <Rect
        x="116"
        y="99"
        width="82"
        height="6"
        rx="3"
        fill={BrandColors.gold}
      />
      <Rect
        x="110"
        y="122"
        width="100"
        height="30"
        rx="6"
        fill={colors.muted}
        opacity={0.5}
      />
      <Rect
        x="116"
        y="136"
        width="60"
        height="6"
        rx="3"
        fill={BrandColors.alliance}
      />
      <Rect
        x="110"
        y="159"
        width="100"
        height="30"
        rx="6"
        fill={colors.muted}
        opacity={0.5}
      />
      <Rect
        x="116"
        y="173"
        width="70"
        height="6"
        rx="3"
        fill={BrandColors.coalition}
      />
      <Ellipse
        cx="160"
        cy="255"
        rx="70"
        ry="8"
        fill={colors.muted}
        opacity={0.5}
      />
    </Svg>
  );
}

export function CandidateIllustration({
  width = 280,
  height = 245,
}: IllustProps) {
  const { colors } = useThemeColors();
  return (
    <Svg width={width} height={height} viewBox="0 0 320 280" fill="none">
      <Circle cx="160" cy="100" r="48" fill={colors.muted} />
      <Circle cx="160" cy="90" r="22" fill={BrandColors.electionNavy} opacity={0.25} />
      <Rect
        x="90"
        y="160"
        width="140"
        height="70"
        rx="16"
        fill={colors.card}
        stroke={colors.border}
        strokeWidth="2"
      />
      <Rect
        x="110"
        y="175"
        width="100"
        height="10"
        rx="3"
        fill={BrandColors.electionNavy}
      />
      <Rect
        x="120"
        y="195"
        width="80"
        height="8"
        rx="3"
        fill={BrandColors.gold}
      />
      <Ellipse
        cx="160"
        cy="255"
        rx="70"
        ry="8"
        fill={colors.muted}
        opacity={0.5}
      />
    </Svg>
  );
}

export function ResultsIllustration({
  width = 280,
  height = 245,
}: IllustProps) {
  const { colors } = useThemeColors();
  return (
    <Svg width={width} height={height} viewBox="0 0 320 280" fill="none">
      <Rect
        x="60"
        y="50"
        width="200"
        height="160"
        rx="16"
        fill={colors.card}
        stroke={colors.border}
        strokeWidth="2"
      />
      <Rect x="80" y="80" width="120" height="16" rx="4" fill={BrandColors.alliance} />
      <Rect x="80" y="110" width="90" height="16" rx="4" fill={BrandColors.coalition} />
      <Rect x="80" y="140" width="60" height="16" rx="4" fill={BrandColors.gold} />
      <Rect x="80" y="170" width="40" height="16" rx="4" fill={colors.muted} />
      <Ellipse
        cx="160"
        cy="255"
        rx="70"
        ry="8"
        fill={colors.muted}
        opacity={0.5}
      />
    </Svg>
  );
}

export function ReadyIllustration({
  width = 280,
  height = 245,
}: IllustProps) {
  const { colors } = useThemeColors();
  return (
    <Svg width={width} height={height} viewBox="0 0 320 280" fill="none">
      <Circle cx="160" cy="120" r="70" fill={BrandColors.electionNavy} opacity={0.12} />
      <Circle cx="160" cy="120" r="48" fill={BrandColors.utgGreen} opacity={0.2} />
      <Rect
        x="130"
        y="105"
        width="18"
        height="40"
        rx="4"
        fill={BrandColors.utgGreen}
        transform="rotate(-40 139 125)"
      />
      <Rect
        x="148"
        y="95"
        width="18"
        height="55"
        rx="4"
        fill={BrandColors.utgGreen}
        transform="rotate(40 157 122)"
      />
      <Ellipse
        cx="160"
        cy="255"
        rx="70"
        ry="8"
        fill={colors.muted}
        opacity={0.5}
      />
    </Svg>
  );
}
