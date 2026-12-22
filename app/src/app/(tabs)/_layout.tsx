import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  View,
} from "react-native";
import { Tabs, usePathname, useRouter } from "expo-router";
import { useAuth } from "@clerk/expo";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { streamLiveVoteTotals } from "@/lib/api";
import { rememberNavPath } from "@/lib/navHistory";
import { getOnboardingDone } from "@/lib/storage";
import { usePublicStore } from "@/store/publicStore";

function LiveResultsUpdates() {
  const electionId = usePublicStore((store) => store.data.electionId);
  const visibility = usePublicStore((store) => store.data.resultsVisibility);
  const hasPartialRelease = usePublicStore((store) => {
    const scope = store.data.officialResultsScope;
    return Boolean(scope && scope.publishedStations < scope.totalStations);
  });
  const [appState, setAppState] = useState(AppState.currentState);

  useEffect(() => {
    const sub = AppState.addEventListener("change", setAppState);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!electionId || appState !== "active" || (visibility === "official" && !hasPartialRelease)) return;
    const controller = new AbortController();
    let connected = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const poll = () => {
      if (!connected) void usePublicStore.getState().refreshLive();
    };
    const connect = async () => {
      try {
        await streamLiveVoteTotals(electionId, controller.signal, (totals) => {
          if (controller.signal.aborted) return;
          const store = usePublicStore.getState();
          if (totals) {
            connected = true;
            store.applyLiveTotals(electionId, totals);
          } else {
            connected = false;
            store.stopLiveTotals(electionId);
            void store.refreshLive({ fresh: true });
          }
        });
      } catch {
        // The regular refresh continues until the stream reconnects.
      } finally {
        connected = false;
        if (!controller.signal.aborted) {
          usePublicStore.getState().stopLiveTotals(electionId);
          retry = setTimeout(connect, 6_000 + Math.random() * 3_000);
        }
      }
    };

    poll();
    if (visibility === "live") void connect();
    const pollInterval = setInterval(poll, visibility === "live" ? 6_000 : 20_000);

    return () => {
      controller.abort();
      clearTimeout(retry);
      clearInterval(pollInterval);
      usePublicStore.getState().stopLiveTotals(electionId);
    };
  }, [appState, electionId, visibility, hasPartialRelease]);
  return null;
}

export default function TabsLayout() {
  const { colors } = useThemeColors();
  const { isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  // Remember the last non-FAQ/About screen so secondary back buttons work.
  useEffect(() => {
    rememberNavPath(pathname);
  }, [pathname]);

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
      <LiveResultsUpdates />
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
