import { useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/AppText";
import { DotMatrixDisplay } from "@/components/DotMatrixDisplay";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Size the 5×7 LED row to reference proportions:
 * display spans most of the band; ~one-digit margin each side.
 * HH:MM:SS → 36 lit cols + intra gaps + 7 char gaps.
 */
function ledMetrics(panelWidth: number) {
  if (panelWidth <= 0) {
    return { cell: 4.85, gap: 1.4, charGap: 5.2, padH: 16 };
  }
  const padH = Math.max(14, Math.round(panelWidth * 0.04));
  const inner = panelWidth - padH * 2;
  const target = inner * 0.9;
  const cell = Math.min(5.3, Math.max(4.6, target / 52));
  const gap = cell * 0.3;
  const charGap = cell * 1.12;
  return { cell, gap, charGap, padH };
}

type CountdownParts = {
  hours: string;
  minutes: string;
  seconds: string;
  closed: boolean;
};

function getCountdownParts(closesAt: Date, now: Date): CountdownParts {
  const diff = closesAt.getTime() - now.getTime();
  if (diff <= 0) {
    return {
      hours: "00",
      minutes: "00",
      seconds: "00",
      closed: true,
    };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    closed: false,
  };
}

const VOTE_RED = "#FF3B30";

const CLOSED_PARTS: CountdownParts = {
  hours: "00",
  minutes: "00",
  seconds: "00",
  closed: true,
};

function parseCloseDate(closesAt?: string | null): Date | null {
  if (!closesAt) return null;
  const parsed = new Date(closesAt);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Onboarding-only: invent a short live timer so the LED isn't frozen at zeros. */
function demoCloseDate() {
  const minutes = Math.floor(Math.random() * 60);
  const seconds = Math.floor(Math.random() * 60);
  return new Date(Date.now() + (6 * 3600 + minutes * 60 + seconds) * 1000);
}

export function LiveElectionCard({
  union,
  year,
  closesAt,
  onVote,
  status = "live",
  votingOpen,
  voted = false,
  /** Ballot casting requires a network connection. */
  offline = false,
  /** Onboarding / demo: freeze LED + lighter chrome so the slide stays smooth. */
  preview = false,
}: {
  union: string;
  year: string;
  closesAt?: string | null;
  onVote?: () => void;
  /** Archived years show final results — no countdown / vote. */
  status?: "live" | "final";
  /** When false, treat as closed even if status is still "live". */
  votingOpen?: boolean;
  /** Ballot already cast — show Review (read-only), not a locked Voted state. */
  voted?: boolean;
  offline?: boolean;
  preview?: boolean;
}) {
  const { colors, isDark } = useThemeColors();
  const accent = colors.primary;
  const isFinal = status === "final";
  // Election is binary: open (ticking) or closed (zeros). Never invent a
  // live countdown on the real home card when closesAt is missing.
  const closeDate = useMemo(() => {
    const parsed = parseCloseDate(closesAt);
    if (parsed) return parsed;
    if (preview) return demoCloseDate();
    return null;
  }, [closesAt, preview]);

  const forcedClosed =
    isFinal || votingOpen === false || (!preview && closeDate == null);

  const [parts, setParts] = useState<CountdownParts>(() => {
    if (forcedClosed) return CLOSED_PARTS;
    return getCountdownParts(closeDate!, new Date());
  });
  const [panelW, setPanelW] = useState(0);
  const [displayUnion, setDisplayUnion] = useState(union);
  const titleOpacity = useSharedValue(1);

  // Keep LED in sync with props immediately (no one-frame "live → closed" flash).
  useEffect(() => {
    // Onboarding freezes the demo LED; don't overwrite with zeros.
    if (preview) return;
    if (forcedClosed || !closeDate) {
      setParts(CLOSED_PARTS);
      return;
    }
    const tick = () => setParts(getCountdownParts(closeDate, new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [closeDate, forcedClosed, preview]);

  // Crossfade union label when it cycles (onboarding) so the swap isn't abrupt.
  useEffect(() => {
    if (union === displayUnion) return;
    if (preview) {
      // Soft opacity pulse without runOnJS mid-frame (cheaper on low-end devices).
      titleOpacity.value = withTiming(0, { duration: 140 }, (finished) => {
        if (!finished) return;
        runOnJS(setDisplayUnion)(union);
        titleOpacity.value = withTiming(1, { duration: 180 });
      });
      return;
    }
    const ease = Easing.out(Easing.cubic);
    titleOpacity.value = withTiming(0, { duration: 200, easing: ease }, (finished) => {
      if (!finished) return;
      runOnJS(setDisplayUnion)(union);
      titleOpacity.value = withTiming(1, { duration: 260, easing: ease });
    });
  }, [displayUnion, preview, titleOpacity, union]);

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: (1 - titleOpacity.value) * (preview ? 2 : 4) }],
  }));

  const showClosed = forcedClosed || parts.closed;
  const led = showClosed
    ? "00:00:00"
    : `${parts.hours}:${parts.minutes}:${parts.seconds}`;
  const metrics = useMemo(() => ledMetrics(panelW), [panelW]);
  // After casting, keep the button active as Review. Only block new votes
  // when offline or the race is closed.
  const voteClosed = voted ? false : showClosed || offline;
  const voteLabel = voted ? "Review" : offline ? "Offline" : "Vote";
  const voteTone = voted
    ? accent
    : voteClosed
      ? isDark
        ? colors.border
        : "#C5CBD6"
      : VOTE_RED;

  const onLedLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - panelW) > 1) setPanelW(w);
  };

  return (
    <View
      style={{
        width: "100%",
        alignSelf: "stretch",
        backgroundColor: colors.card,
        // Preview (onboarding) docks under the sheet — square bottom, soft top only.
        // Home card stays fully rounded.
        borderTopLeftRadius: 12,
        borderTopRightRadius: 12,
        borderBottomLeftRadius: preview ? 0 : 12,
        borderBottomRightRadius: preview ? 0 : 12,
        overflow: "hidden",
        shadowColor: "#000",
        shadowOpacity: preview ? 0.08 : isDark ? 0.35 : 0.12,
        shadowRadius: preview ? 10 : 18,
        shadowOffset: { width: 0, height: preview ? 4 : 8 },
        elevation: preview ? 3 : 8,
        borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
        borderColor: colors.border,
      }}
    >
      {/* Header only — LED below is edge-to-edge L/R/bottom */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
          paddingTop: preview ? 20 : 16,
          paddingHorizontal: 18,
          // Taller white header in preview so it meets the onboarding sheet cleanly.
          paddingBottom: preview ? 56 : 24,
          minHeight: preview ? 120 : undefined,
        }}
      >
        <View style={{ flex: 1, gap: 4, minWidth: 0, paddingTop: 2 }}>
          <Animated.View style={titleStyle}>
            <AppText
              numberOfLines={1}
              style={{
                fontFamily: "PlusJakartaSans_800ExtraBold",
                fontSize: 22,
                lineHeight: 28,
                color: colors.foreground,
                letterSpacing: -0.3,
              }}
            >
              {displayUnion} {year}
            </AppText>
          </Animated.View>
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "PlusJakartaSans_500Medium",
              fontSize: 16,
              color: colors.mutedForeground,
            }}
          >
            {isFinal
              ? "Final results"
              : showClosed
                ? "Voting ended"
                : "Close in"}
          </AppText>
        </View>

        {!isFinal || voted ? (
          <Pressable
            onPress={voteClosed ? undefined : onVote}
            disabled={voteClosed}
            accessibilityRole="button"
            accessibilityLabel={voteLabel}
            style={{
              backgroundColor: voteTone,
              borderRadius: 999,
              paddingVertical: 10,
              paddingHorizontal: 20,
              minWidth: 88,
              alignItems: "center",
              justifyContent: "center",
              ...(!voteClosed && !preview
                ? {
                    shadowColor: voted ? accent : VOTE_RED,
                    shadowOpacity: 0.45,
                    shadowRadius: 12,
                    shadowOffset: { width: 0, height: 4 },
                    ...(Platform.OS === "android" ? { elevation: 6 } : null),
                  }
                : null),
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 15,
                color: "#FFFFFF",
                includeFontPadding: false,
              }}
            >
              {voteLabel}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {/*
        Black band ≈ 40–45% of card. Digits scale to panel width
        (bigger than 4.25, under the previous 5.5 overshoot).
      */}
      <View
        onLayout={onLedLayout}
        style={{
          backgroundColor: "#0A0A0A",
          paddingVertical: 18,
          paddingHorizontal: metrics.padH,
          alignItems: "center",
          justifyContent: "center",
          minHeight: 92,
        }}
      >
        <DotMatrixDisplay
          value={led}
          cellSize={metrics.cell}
          gap={metrics.gap}
          charGap={metrics.charGap}
          surround={0}
        />
      </View>
    </View>
  );
}
