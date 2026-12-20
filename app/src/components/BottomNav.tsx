import { useEffect, useState } from "react";
import { ICON_STROKE, ICON_STROKE_ACTIVE } from "@/constants/icons";
import {
  type LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BarChart3, Flag, Home, Users } from "lucide-react-native";
import { type Href, usePathname, useRouter, useSegments } from "expo-router";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { AppText } from "@/components/AppText";
import { useThemeColors } from "@/hooks/useThemeColors";
import { NAV_MAX } from "@/lib/layout";

const BAR_BG = "#162B5A";
const ACTIVE_FG = "#162B5A";
const INACTIVE_FG = "#FFFFFF";

const tabs = [
  {
    href: "/home" as const,
    name: "home",
    label: "Home",
    icon: Home,
    iconSize: 22,
    activeWidth: 118,
  },
  {
    href: "/candidates" as const,
    name: "candidates",
    label: "People",
    icon: Users,
    iconSize: 22,
    activeWidth: 118,
  },
  {
    href: "/results" as const,
    name: "results",
    label: "Results",
    icon: BarChart3,
    iconSize: 22,
    activeWidth: 120,
  },
  {
    href: "/parties" as const,
    name: "parties",
    label: "Parties",
    icon: Flag,
    iconSize: 22,
    activeWidth: 118,
  },
] as const;

/** Side / bottom gap around the floating capsule. */
export const FLOATING_NAV_SIDE_INSET = 16;
/**
 * Gap from the physical screen bottom to the floating pill.
 * Do NOT add the full home-indicator inset here — on iPhone 15 that is ~34px
 * and leaves a large empty band under the bar. The pill sits in that zone;
 * scroll clearance still accounts for the real inset below.
 */
export const FLOATING_NAV_EDGE_GAP = 10;

export const FLOATING_NAV_BAR_HEIGHT = 56;
const BAR_INSET = 4;
const ACTIVE_PILL_HEIGHT = FLOATING_NAV_BAR_HEIGHT - BAR_INSET * 2;

const SPRING = {
  damping: 22,
  stiffness: 220,
  mass: 0.7,
  overshootClamping: false,
};

/** Extra scroll padding so list content clears the floating pill + home indicator. */
export function useFloatingNavClearance() {
  const insets = useSafeAreaInsets();
  return (
    FLOATING_NAV_BAR_HEIGHT +
    FLOATING_NAV_EDGE_GAP +
    Math.max(0, insets.bottom) +
    16
  );
}

type TabItem = (typeof tabs)[number];

function NavTab({
  tab,
  active,
  width,
  onPress,
}: {
  tab: TabItem;
  active: boolean;
  width: number;
  onPress: () => void;
}) {
  const widthSv = useSharedValue(width);
  const activeSv = useSharedValue(active ? 1 : 0);
  const Icon = tab.icon;

  useEffect(() => {
    widthSv.value = withSpring(width, SPRING);
  }, [width, widthSv]);

  useEffect(() => {
    activeSv.value = withTiming(active ? 1 : 0, {
      duration: 200,
      easing: Easing.out(Easing.quad),
    });
  }, [active, activeSv]);

  const slotStyle = useAnimatedStyle(() => ({
    width: widthSv.value,
  }));

  const pillStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      activeSv.value,
      [0, 1],
      ["transparent", "#FFFFFF"],
    ),
  }));

  return (
    <Animated.View style={[styles.slot, slotStyle]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={tab.label}
        hitSlop={6}
        style={styles.pressable}
      >
        <Animated.View
          style={[styles.pill, active && styles.pillActive, pillStyle]}
        >
          <View style={styles.iconWrap}>
            <Icon
              size={tab.iconSize}
              color={active ? ACTIVE_FG : INACTIVE_FG}
              strokeWidth={active ? ICON_STROKE_ACTIVE : ICON_STROKE}
            />
          </View>
          {active ? (
            <Animated.View
              entering={FadeIn.duration(180)}
              exiting={FadeOut.duration(120)}
              style={styles.labelWrap}
            >
              <AppText numberOfLines={1} style={styles.activeLabel}>
                {tab.label}
              </AppText>
            </Animated.View>
          ) : null}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const segments = useSegments();
  const router = useRouter();
  const { isDark } = useThemeColors();
  const [innerWidth, setInnerWidth] = useState(0);

  const isActive = (name: string, href: string) => {
    const routeSegments: readonly string[] = segments;
    if (routeSegments.includes(name)) return true;
    if (pathname === href) return true;
    if (pathname.endsWith(`/${name}`)) return true;
    return false;
  };

  const matchedIndex = tabs.findIndex((tab) => isActive(tab.name, tab.href));
  const activeIndex = matchedIndex >= 0 ? matchedIndex : -1;
  const activeTab = activeIndex >= 0 ? tabs[activeIndex] : null;

  const onBarLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.width - BAR_INSET * 2;
    if (next > 0 && Math.abs(next - innerWidth) > 1) {
      setInnerWidth(next);
    }
  };

  const idleCount = activeTab ? tabs.length - 1 : tabs.length;
  const idleWidth =
    innerWidth > 0
      ? Math.max(
          40,
          activeTab
            ? (innerWidth - activeTab.activeWidth) / idleCount
            : innerWidth / idleCount,
        )
      : 48;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        {
          paddingHorizontal: FLOATING_NAV_SIDE_INSET,
          bottom: FLOATING_NAV_EDGE_GAP,
          alignItems: "center",
        },
      ]}
    >
      <View
        style={[
          styles.bar,
          styles.shadow,
          {
            maxWidth: NAV_MAX,
            backgroundColor: isDark ? "#141414" : BAR_BG,
            borderWidth: isDark ? 1 : 0,
            borderColor: "#2c2c2c",
          },
        ]}
        onLayout={onBarLayout}
      >
        {tabs.map((tab, index) => {
          const active = index === activeIndex;
          return (
            <NavTab
              key={tab.href}
              tab={tab}
              active={active}
              width={active && activeTab ? activeTab.activeWidth : idleWidth}
              onPress={() => router.replace(tab.href as Href)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    zIndex: 50,
  },
  bar: {
    width: "100%",
    height: FLOATING_NAV_BAR_HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: BAR_BG,
    borderRadius: FLOATING_NAV_BAR_HEIGHT / 2,
    padding: BAR_INSET,
  },
  shadow: Platform.select({
    ios: {
      shadowColor: "#0f1729",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.28,
      shadowRadius: 14,
    },
    android: {
      elevation: 12,
    },
    default: {},
  }) as object,
  slot: {
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  pressable: {
    height: "100%",
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    height: ACTIVE_PILL_HEIGHT,
    minWidth: 44,
    borderRadius: ACTIVE_PILL_HEIGHT / 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 0,
  },
  pillActive: {
    paddingHorizontal: 16,
    gap: 8,
    alignSelf: "stretch",
    width: "100%",
  },
  iconWrap: {
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  labelWrap: {
    justifyContent: "center",
    flexShrink: 1,
  },
  activeLabel: {
    fontFamily: "Manrope_700Bold",
    fontSize: 13,
    color: ACTIVE_FG,
  },
});
