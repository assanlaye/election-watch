import { useEffect, useState } from "react";
import { ActivityIndicator, Image, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth, useUser } from "@clerk/expo";

import { AppText } from "@/components/AppText";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import {
  backfillHomeUnitToClerk,
  homeUnitFromClerkMetadata,
  resolveAndCacheHomeUnit,
} from "@/lib/homeUnit";
import { getOnboardingDone } from "@/lib/storage";

export default function SplashGate() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();
  const { user, isLoaded: userLoaded } = useUser();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), 2800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!splashDone || !isLoaded) return;
    // Wait for Clerk user when signed in so we can restore homeUnit from profile.
    if (isSignedIn && !userLoaded) return;

    let cancelled = false;
    void (async () => {
      // Funnel: onboarding → association (once) → sign-in → home.
      const onboardingDone = await getOnboardingDone();
      if (cancelled) return;

      if (!onboardingDone) {
        router.replace("/onboarding");
        return;
      }

      const clerkHome = homeUnitFromClerkMetadata(
        user?.unsafeMetadata as Record<string, unknown> | undefined,
      );
      const home = await resolveAndCacheHomeUnit({ clerkHome });
      if (cancelled) return;

      // Device had home but Clerk did not — stick it on the user profile.
      if (home && isSignedIn && user) {
        void backfillHomeUnitToClerk(user);
      }

      if (!home) {
        router.replace({ pathname: "/vote", params: { purpose: "setup" } });
        return;
      }
      if (!isSignedIn) {
        router.replace("/sign-in");
        return;
      }
      router.replace("/home");
    })();

    return () => {
      cancelled = true;
    };
  }, [splashDone, isLoaded, isSignedIn, userLoaded, user, router]);

  return (
    <View className="flex-1 bg-white">
      <View
        className="flex-1 items-center justify-center px-6"
        style={{ marginTop: -64 }}
      >
        <Image
          source={images.logo}
          style={{ width: 80, height: 80 }}
          resizeMode="contain"
        />
        <View className="mt-3 flex-row items-center">
          <AppText
            className="text-[30px] leading-none tracking-[0.06em]"
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              color: BrandColors.brandNavy,
            }}
          >
            Election{" "}
          </AppText>
          <AppText
            className="text-[30px] leading-none tracking-[0.06em]"
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              color: BrandColors.utgGreen,
            }}
          >
            Watch
          </AppText>
        </View>
        {splashDone && !isLoaded ? (
          <ActivityIndicator
            className="mt-8"
            color={BrandColors.electionNavy}
          />
        ) : null}
      </View>

      <View className="items-center px-6 pb-14">
        <AppText
          className="text-sm"
          style={{
            fontFamily: "PlusJakartaSans_500Medium",
            color: "#707070",
          }}
        >
          Brought to you by
        </AppText>
        <AppText
          className="text-xl tracking-tight"
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            color: "#2E2E2E",
          }}
        >
          Assanlaye
        </AppText>
        <AppText
          className="mt-4 text-[10px] tracking-[0.14em]"
          style={{
            fontFamily: "PlusJakartaSans_600SemiBold",
            color: "#8A8A8A",
          }}
        >
          CRAFTED WITH{" "}
          <AppText style={{ color: BrandColors.heart }}>❤</AppText> BY ALASSAN
          SAINE
        </AppText>
      </View>
    </View>
  );
}
