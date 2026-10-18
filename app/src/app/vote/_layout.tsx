import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { Stack, useRouter } from "expo-router";
import { useAuth } from "@clerk/expo";

import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useBallotStore } from "@/store/ballotStore";

export default function VoteLayout() {
  const { colors } = useThemeColors();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const router = useRouter();
  const hydrate = useBallotStore((s) => s.hydrate);
  const hydrated = useBallotStore((s) => s.hydrated);

  useEffect(() => {
    void hydrate(userId);
  }, [hydrate, userId]);

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.replace("/sign-in");
    }
  }, [isLoaded, isSignedIn, router]);

  if (!isLoaded || !isSignedIn || !hydrated) {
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
      <Stack.Screen name="ballot" />
    </Stack>
  );
}
