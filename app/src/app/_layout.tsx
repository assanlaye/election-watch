import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { ClerkProvider } from "@clerk/expo";
import { tokenCache as secureTokenCache } from "@clerk/expo/token-cache";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  useFonts,
  PlusJakartaSans_300Light,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  initialWindowMetrics,
  SafeAreaProvider,
} from "react-native-safe-area-context";

import { NotificationEnablePrompt } from "@/components/NotificationEnablePrompt";
import { PushBootstrap } from "@/components/PushBootstrap";
import { PwaInstallPrompt } from "@/components/PwaInstallPrompt";
import { WebPushRefreshListener } from "@/components/WebPushRefreshListener";
import { useThemeColors } from "@/hooks/useThemeColors";
import { useThemeStore } from "@/store/themeStore";

import "../global.css";

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

if (!publishableKey) {
  throw new Error("Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY. Add your key to .env.\nRun: 1) clerk auth login  2) clerk link  3) clerk env pull — then restart the dev server.");
}

/** SecureStore is native-only; on web Clerk keeps the session in memory. */
const tokenCache = Platform.OS === "web" ? undefined : secureTokenCache;

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { colors, isDark } = useThemeColors();

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      {/* Keep status bar visible — hide only for true immersive media.
          Layout clearance comes from safe-area insets, not this chrome. */}
      <StatusBar style={isDark ? "light" : "dark"} hidden={false} />
      <PushBootstrap />
      <PwaInstallPrompt />
      <WebPushRefreshListener />
      <NotificationEnablePrompt />
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="vote" />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  const hydrate = useThemeStore((s) => s.hydrate);
  const hydrated = useThemeStore((s) => s.hydrated);
  // Expo web (static) SSR must not start Clerk script load until the browser is ready.
  const [webReady, setWebReady] = useState(Platform.OS !== "web");

  const [fontsLoaded] = useFonts({
    PlusJakartaSans_300Light,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    setWebReady(true);
  }, []);

  useEffect(() => {
    if (fontsLoaded && hydrated) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, hydrated]);

  if (!fontsLoaded || !hydrated || !webReady) {
    return null;
  }

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <RootNavigator />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ClerkProvider>
  );
}