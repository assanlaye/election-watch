import { useEffect, useState } from "react";
import { Image, View } from "react-native";
import { useRouter } from "expo-router";

import { AppText } from "@/components/AppText";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { getOnboardingDone } from "@/lib/storage";

export default function SplashGate() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 2800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready) return;

    let cancelled = false;
    void (async () => {
      const done = await getOnboardingDone();
      if (cancelled) return;
      router.replace(done ? "/home" : "/onboarding");
    })();

    return () => {
      cancelled = true;
    };
  }, [ready, router]);

  return (
    <View className="flex-1 bg-white">
      <View className="flex-1 items-center justify-center px-6" style={{ marginTop: -64 }}>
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
