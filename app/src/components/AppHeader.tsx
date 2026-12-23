import { useEffect } from "react";
import { Platform, Pressable, View } from "react-native";
import { useAuth } from "@clerk/expo";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BellRing } from "lucide-react-native";

import { AppMenu } from "@/components/AppMenu";
import { AppText } from "@/components/AppText";
import { UserProfileButton } from "@/components/UserProfileButton";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useAnnouncementReadStore } from "@/store/announcementReadStore";

/**
 * Facebook-style top chrome:
 * - Status bar stays visible (time/battery sit on the header background).
 * - Header background extends edge-to-edge under the status bar.
 * - Exactly one top inset: system safe-area (no floors, no double pad).
 * - Toolbar taller than the 36px avatar so it breathes top and bottom.
 */
const TOOLBAR_HEIGHT = 56;

export function AppHeader() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const {
    data: { announcements },
  } = usePublicAppData();
  const { userId } = useAuth();
  const readAccountId = useAnnouncementReadStore((s) => s.accountId);
  const seenIds = useAnnouncementReadStore((s) => s.seenIds);
  const loadSeen = useAnnouncementReadStore((s) => s.load);

  useEffect(() => {
    if (userId) void loadSeen(userId);
  }, [loadSeen, userId]);

  // Only unseen announcements count. Stay blank until this account's saved
  // list has loaded, so seen ones never flash back.
  const count =
    userId && readAccountId === userId
      ? announcements.filter((item) => !seenIds.has(item.id)).length
      : 0;

  // One inset only. Web falls back to CSS env when the JS inset is still 0.
  const paddingTop =
    Platform.OS === "web" && insets.top === 0
      ? ("env(safe-area-inset-top)" as unknown as number)
      : insets.top;

  return (
    <View
      style={{
        paddingTop,
        backgroundColor: colors.card,
        borderBottomWidth: 1,
        borderBottomColor: colors.border,
      }}
    >
      <View
        style={{
          height: TOOLBAR_HEIGHT,
          paddingHorizontal: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ zIndex: 10, width: 40, alignItems: "flex-start" }}>
          <UserProfileButton />
        </View>

        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "Manrope_700Bold",
              fontSize: 15,
              letterSpacing: 0.6,
              color: colors.foreground,
            }}
          >
            ELECTION WATCH
          </AppText>
        </View>

        <View
          style={{
            zIndex: 10,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Pressable
            accessibilityLabel={
              count > 0 ? `Announcements, ${count} new` : "Announcements"
            }
            onPress={() => router.push("/announcements")}
            style={{
              height: 40,
              width: 40,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: 20,
            }}
            hitSlop={8}
          >
            <View>
              <BellRing size={22} color={colors.foreground} />
              {count > 0 ? (
                <View
                  style={{
                    position: "absolute",
                    right: -4,
                    top: -4,
                    minWidth: 12,
                    height: 12,
                    borderRadius: 6,
                    paddingHorizontal: 2,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#ef4444",
                  }}
                >
                  <AppText
                    style={{
                      fontFamily: "Manrope_700Bold",
                      fontSize: 9,
                      lineHeight: 10,
                      color: "#ffffff",
                    }}
                  >
                    {count > 99 ? "99+" : String(count)}
                  </AppText>
                </View>
              ) : null}
            </View>
          </Pressable>
          <AppMenu />
        </View>
      </View>
    </View>
  );
}
