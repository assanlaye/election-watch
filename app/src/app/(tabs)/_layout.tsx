import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { Tabs, useRouter } from "expo-router";
import { useAuth } from "@clerk/expo";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getOnboardingDone } from "@/lib/storage";
import { usePublicStore } from "@/store/publicStore";

/** Keep Home and Results totals current while voting is open, without a loading flash. */
function LiveTotalsPoller() {
  useEffect(() => {
    const id = setInterval(() => {
      const { data, refreshLive } = usePublicStore.getState();
      if (!data.votingOpen) return;
      void refreshLive();
    }, 6_000);
    return () => clearInterval(id);
  }, []);
  return null;
}

export default function TabsLayout() {
  const { colors } = useThemeColors();
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoaded || isSignedIn) return;

    let cancelled = false;
    void (async () => {
      const onboardingDone = await getOnboardingDone();
      if (cancelled) return;
      // Unsigned: onboarding first, then auth — never jump straight past intro.
      router.replace(onboardingDone ? "/sign-in" : "/onboarding");
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, router]);

  if (!isLoaded || !isSignedIn) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ backgroundColor: colors.background }}
      >
        <ActivityIndicator color={BrandColors.electionNavy} />
      </View>
    );
  }

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <LiveTotalsPoller />
      <AppHeader />

      <View className="flex-1">
        <Tabs
          tabBar={() => null}
          screenOptions={{
            headerShown: false,
          }}
        >
          <Tabs.Screen name="home" />
          <Tabs.Screen name="candidates" />
          <Tabs.Screen name="results" />
          <Tabs.Screen name="parties" />
          <Tabs.Screen name="announcements" options={{ href: null }} />
          <Tabs.Screen name="faq" options={{ href: null }} />
          <Tabs.Screen name="about" options={{ href: null }} />
        </Tabs>

        <BottomNav />
      </View>
    </View>
  );
}
