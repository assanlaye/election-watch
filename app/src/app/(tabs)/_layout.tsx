import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  View,
} from "react-native";
import { Tabs, usePathname, useRouter } from "expo-router";
import { useAuth, useUser } from "@clerk/expo";
import { AppHeader } from "@/components/AppHeader";
import { BottomNav } from "@/components/BottomNav";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { streamLiveVoteTotals } from "@/lib/api";
import { homeUnitFromClerkMetadata, resolveHomeUnit } from "@/lib/homeUnit";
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
        // The server renews working streams about once a minute, so rejoin
        // quickly. Back off only when no live connection was established.
        const wasConnected = connected;
        connected = false;
        if (!controller.signal.aborted) {
          usePublicStore.getState().stopLiveTotals(electionId);
          retry = setTimeout(
            connect,
            wasConnected
              ? 250 + Math.random() * 750
              : 6_000 + Math.random() * 3_000,
          );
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
  const { user } = useUser();
  const accountId = user?.id ?? null;
  const clerkHome = homeUnitFromClerkMetadata(user?.unsafeMetadata);
  /** Account whose confirmed association has been found. */
  const [homeReadyFor, setHomeReadyFor] = useState<string | null>(null);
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
      // Sign-in itself sends anyone without an association to the chooser.
      router.replace(onboardingDone ? "/sign-in" : "/onboarding");
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn, router]);

  // No tab opens until this student has confirmed their own association.
  useEffect(() => {
    if (!isLoaded || !isSignedIn || !accountId) return;
    let cancelled = false;
    void resolveHomeUnit({ userId: accountId, clerkHome })
      .catch(() => clerkHome)
      .then((home) => {
        if (cancelled) return;
        if (home) setHomeReadyFor(accountId);
        else router.replace({ pathname: "/vote", params: { purpose: "setup" } });
      });
    return () => {
      cancelled = true;
    };
  }, [accountId, clerkHome, isLoaded, isSignedIn, router]);

  if (!isLoaded || !isSignedIn || !accountId || homeReadyFor !== accountId) {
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
