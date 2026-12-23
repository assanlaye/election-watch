import { useCallback, useMemo } from "react";
import { AppState, ScrollView, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { AlertCircle, Award, Info } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { PageHeader } from "@/components/PageHeader";
import { WebPushEnableButton } from "@/components/WebPushEnableButton";
import { BrandColors } from "@/constants/themeColors";
import type { Announcement } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useAnnouncementReadStore } from "@/store/announcementReadStore";

const typeConfig = {
  urgent: {
    icon: AlertCircle,
    iconColor: "#ef4444",
    label: "Urgent",
  },
  info: {
    icon: Info,
    iconColor: BrandColors.info,
    label: "Info",
  },
  result: {
    icon: Award,
    iconColor: BrandColors.gold,
    label: "Result",
  },
} as const;

function formatRelativeTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  const seconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (seconds < 60) return "just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;

  return `${Math.floor(days / 365)}y ago`;
}

function AnnouncementCard({ item }: { item: Announcement }) {
  const { colors } = useThemeColors();
  const config = typeConfig[item.type] ?? typeConfig.info;
  const Icon = config.icon;

  return (
    <View
      className="rounded-xl border p-4"
      style={{
        backgroundColor: colors.card,
        borderColor: colors.border,
      }}
    >
      <View className="flex-row items-start gap-3">
        <View className="shrink-0">
          <Icon size={24} color={config.iconColor} />
        </View>

        <View className="min-w-0 flex-1">
          <AppText
            className="mb-1 text-sm uppercase"
            style={{
              fontFamily: "Manrope_700Bold",
              color: config.iconColor,
              lineHeight: 24,
            }}
          >
            {config.label}
          </AppText>

          <AppText
            className="mb-1 text-base"
            style={{
              fontFamily: "Manrope_700Bold",
              color: colors.foreground,
            }}
          >
            {item.title}
          </AppText>
          <AppText
            className="mb-2 text-sm leading-5"
            style={{ color: colors.mutedForeground }}
          >
            {item.body}
          </AppText>
          <AppText
            className="text-base"
            style={{
              fontFamily: "Manrope_300Light",
              color: colors.mutedForeground,
            }}
          >
            {formatRelativeTime(item.date)}
          </AppText>
        </View>
      </View>
    </View>
  );
}

export default function AnnouncementsScreen() {
  const {
    data: { announcements },
    awaitingElection,
    refresh,
  } = usePublicAppData();
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const { refreshControl } = usePullToRefresh(refresh);

  const sorted = useMemo(
    () =>
      [...announcements].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    [announcements],
  );

  const readAccountId = useAnnouncementReadStore((s) => s.accountId);
  const markSeen = useAnnouncementReadStore((s) => s.markSeen);

  // Seen means shown on this open screen with the app in front. This also runs
  // for announcements that arrive while the list is open.
  useFocusEffect(
    useCallback(() => {
      if (awaitingElection || !readAccountId) return;
      const markShown = () => {
        if (AppState.currentState === "active") {
          markSeen(sorted.map((item) => item.id));
        }
      };
      markShown();
      const sub = AppState.addEventListener("change", markShown);
      return () => sub.remove();
    }, [awaitingElection, markSeen, readAccountId, sorted]),
  );

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: navClearance,
          gap: 12,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        <ContentShell>
        <PageHeader title="Announcements" />
        <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
          <WebPushEnableButton />
        </View>

        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {awaitingElection ? (
            <View
              className="rounded-xl border p-6"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <AppText
                className="text-center text-base"
                style={{ color: colors.mutedForeground }}
              >
                Loading announcements…
              </AppText>
            </View>
          ) : sorted.length === 0 ? (
            <View
              className="rounded-xl border p-6"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <AppText
                className="text-center text-base"
                style={{ color: colors.mutedForeground }}
              >
                No announcements yet.
              </AppText>
            </View>
          ) : (
            sorted.map((item) => (
              <AnnouncementCard key={item.id} item={item} />
            ))
          )}
        </View>
        </ContentShell>
      </ScrollView>
    </View>
  );
}
