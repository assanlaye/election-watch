import { useState } from "react";
import { Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChevronLeft, ChevronRight } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import {
  CandidateIllustration,
  ReadyIllustration,
  ResultsIllustration,
  TrackResultsIllustration,
} from "@/components/OnboardingIllustrations";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";
import { setOnboardingDone } from "@/lib/storage";

const slides = [
  {
    title: "Stay Informed",
    subtitle: "Track Election Results Live",
    description:
      "Follow your university election results in real-time with live vote counts, leaderboards, and position-by-position breakdowns.",
  },
  {
    title: "Meet the Candidates",
    subtitle: "Know Who You're Voting For",
    description:
      "Explore candidate profiles, read their manifestos, and understand their vision before making your choice.",
  },
  {
    title: "Live Results",
    subtitle: "Real-Time Election Updates",
    description:
      "Track results as they come in with live vote counts, progress bars, and position-by-position breakdowns.",
  },
  {
    title: "You're All Set!",
    subtitle: "Ready to Get Started?",
    description:
      "Stay informed with announcements, explore candidates, and be part of the democratic process on campus.",
  },
] as const;

function SlideIllustration({ index }: { index: number }) {
  switch (index) {
    case 0:
      return <TrackResultsIllustration />;
    case 1:
      return <CandidateIllustration />;
    case 2:
      return <ResultsIllustration />;
    default:
      return <ReadyIllustration />;
  }
}

export default function OnboardingScreen() {
  const [current, setCurrent] = useState(0);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const slide = slides[current];
  const isLast = current === slides.length - 1;

  const finish = async () => {
    await setOnboardingDone();
    router.replace("/home");
  };

  return (
    <View
      className="flex-1 items-center justify-between px-6"
      style={{
        backgroundColor: colors.background,
        paddingTop: insets.top + 24,
        paddingBottom: insets.bottom + 24,
      }}
    >
      <View className="w-full flex-row justify-end">
        {!isLast ? (
          <Pressable onPress={() => void finish()}>
            <AppText
              className="text-sm"
              style={{
                fontFamily: "PlusJakartaSans_500Medium",
                color: colors.mutedForeground,
              }}
            >
              Skip
            </AppText>
          </Pressable>
        ) : (
          <View className="h-5" />
        )}
      </View>

      <View
        className="w-full max-w-sm flex-1 items-center justify-center gap-6"
        style={{ marginTop: -16 }}
      >
        <View className="w-full items-center">
          <SlideIllustration index={current} />
        </View>
        <View className="items-center gap-3">
          <AppText
            className="text-xs uppercase tracking-widest"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: BrandColors.gold,
            }}
          >
            {slide.subtitle}
          </AppText>
          <AppText
            className="text-center text-2xl"
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              color: colors.foreground,
            }}
          >
            {slide.title}
          </AppText>
          <AppText
            className="text-center text-sm leading-relaxed"
            style={{ color: colors.mutedForeground }}
          >
            {slide.description}
          </AppText>
        </View>
      </View>

      <View className="w-full max-w-sm gap-5">
        <View className="flex-row items-center justify-center gap-2">
          {slides.map((_, i) => (
            <Pressable
              key={i}
              onPress={() => setCurrent(i)}
              style={{
                height: 8,
                width: i === current ? 28 : 8,
                borderRadius: 999,
                backgroundColor:
                  i === current
                    ? BrandColors.electionNavy
                    : `${colors.mutedForeground}4D`,
              }}
            />
          ))}
        </View>

        <View className="flex-row items-center gap-3">
          {current > 0 ? (
            <Pressable
              onPress={() => setCurrent((c) => c - 1)}
              className="h-12 w-12 items-center justify-center rounded-xl border"
              style={{
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <ChevronLeft size={16} color={colors.foreground} />
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              if (isLast) void finish();
              else setCurrent((c) => c + 1);
            }}
            className="h-12 flex-1 flex-row items-center justify-center rounded-xl"
            style={{ backgroundColor: BrandColors.electionNavy }}
          >
            <AppText
              className="text-base"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: "#ffffff",
              }}
            >
              {isLast ? "Get Started" : "Continue"}
            </AppText>
            {!isLast ? (
              <ChevronRight
                size={16}
                color="#ffffff"
                style={{ marginLeft: 4 }}
              />
            ) : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
