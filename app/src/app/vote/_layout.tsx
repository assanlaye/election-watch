import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import { useAuth, useUser } from "@clerk/expo";
import { homeUnitFromClerkMetadata } from "@/lib/homeUnit";
import { bindBallotStorageAccount } from "@/lib/storage";

import { BrandColors } from "@/constants/themeColors";
import { useIsOnline } from "@/hooks/useIsOnline";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useBallotStore } from "@/store/ballotStore";

export default function VoteLayout() {
  const { colors } = useThemeColors();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const segments = useSegments();
  const isOnline = useIsOnline();
  const hydrate = useBallotStore((s) => s.hydrate);
  const hydrated = useBallotStore((s) => s.hydrated);

  /** Association setup after onboarding is public; casting still requires sign-in. */
  const routeSegments: readonly string[] = segments;
  const onBallot =
    routeSegments.includes("ballot") || routeSegments.includes("program");

  useEffect(() => {
    if (!isLoaded) return;
    bindBallotStorageAccount(isSignedIn ? userId : null);
    void hydrate(
      user ? homeUnitFromClerkMetadata(user.unsafeMetadata) : undefined,
      isSignedIn ? userId : null,
    );
  }, [hydrate, isLoaded, isSignedIn, user, userId]);

  useEffect(() => {
    if (isLoaded && !isSignedIn && onBallot) {
      router.replace("/sign-in");
    }
  }, [isLoaded, isSignedIn, onBallot, router]);

  // Casting is online-only; association setup can still run offline.
  useEffect(() => {
    if (!isOnline && onBallot) {
      router.replace("/home");
    }
  }, [isOnline, onBallot, router]);

  if (!isLoaded || !hydrated || (onBallot && !isSignedIn)) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator color={BrandColors.electionNavy} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, animation: "slide_from_right" }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="program" />
      <Stack.Screen name="ballot" />
    </Stack>
  );
}
