import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { AlertCircle, Award, Info } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { PageHeader } from "@/components/PageHeader";
import { BrandColors } from "@/constants/themeColors";
import type { Announcement } from "@/data/types";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";

const typeConfig = {
  urgent: {
    icon: AlertCircle,
    badgeBg: "#ef4444",
    badgeFg: "#ffffff",
    label: "Urgent",
  },
  info: {
    icon: Info,
    badgeBg: BrandColors.info,
    badgeFg: "#ffffff",
    label: "Info",
  },
  result: {
    icon: Award,
    badgeBg: BrandColors.gold,
    badgeFg: "#0f1729",
    label: "Result",
  },
} as const;

function formatAnnouncementDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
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
        <View
          className="shrink-0 rounded-lg p-2"
          style={{ backgroundColor: config.badgeBg }}
        >
          <Icon size={16} color={config.badgeFg} />
        </View>

        <View className="min-w-0 flex-1">
          <View className="mb-1 flex-row flex-wrap items-center gap-2">
            <View
              className="rounded px-1.5 py-0.5"
              style={{ backgroundColor: config.badgeBg }}
            >
              <AppText
                className="text-[10px] uppercase"
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  color: config.badgeFg,
                }}
              >
                {config.label}
              </AppText>
            </View>
            <AppText
              className="text-xs"
              style={{ color: colors.mutedForeground }}
            >
              {formatAnnouncementDate(item.date)}
            </AppText>
          </View>

          <AppText
            className="mb-1 text-base"
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              color: colors.foreground,
            }}
          >
            {item.title}
          </AppText>
          <AppText
            className="text-sm leading-5"
            style={{ color: colors.mutedForeground }}
          >
            {item.body}
          </AppText>
        </View>
      </View>
    </View>
  );
}

export default function AnnouncementsScreen() {
  const {
    data: { announcements },
  } = usePublicAppData();
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();

  const sorted = useMemo(
    () =>
      [...announcements].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    [announcements],
  );

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: navClearance,
        }}
        showsVerticalScrollIndicator={false}
      >
        <ContentShell style={{ gap: 12 }}>
        <PageHeader title="Announcements" />

        <View style={{ paddingHorizontal: 16, gap: 12 }}>
          {sorted.length === 0 ? (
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
