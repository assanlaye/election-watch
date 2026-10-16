import { Image, Pressable, ScrollView, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronLeft } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";

const FEATURES = [
  "Real-time election results and vote tallies",
  "Detailed candidate profiles and manifestos",
  "Electoral announcements and updates",
  "Multi-union election support",
  "Offline-friendly access with cached data",
  "Dark mode support for accessibility",
];

export default function AboutScreen() {
  const router = useRouter();
  const { colors, isDark } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const bulletColor = isDark ? colors.foreground : BrandColors.electionNavy;

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="flex-row items-center gap-3 border-b px-3 py-3"
        style={{
          backgroundColor: colors.background,
          borderBottomColor: colors.border,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          accessibilityLabel="Go back"
          hitSlop={8}
          className="h-9 w-9 items-center justify-center rounded-lg"
        >
          <ChevronLeft size={22} color={colors.foreground} />
        </Pressable>
        <AppText
          className="text-lg tracking-tight"
          style={{
            fontFamily: "PlusJakartaSans_700Bold",
            color: colors.foreground,
          }}
        >
          About Election Watch
        </AppText>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingBottom: navClearance,
        }}
        showsVerticalScrollIndicator={false}
      >
        <ContentShell
          style={{
            paddingHorizontal: 16,
            paddingTop: 20,
            gap: 20,
          }}
        >
        <View
          className="rounded-xl border p-4"
          style={{
            backgroundColor: colors.card,
            borderColor: colors.border,
          }}
        >
          <View className="mb-4 flex-row items-start gap-3">
            <Image
              source={images.logo}
              style={{ width: 56, height: 56, borderRadius: 28 }}
              resizeMode="cover"
            />
            <View className="min-w-0 flex-1">
              <AppText
                className="text-sm"
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  color: colors.foreground,
                }}
              >
                Election Watch
              </AppText>
              <AppText
                className="mt-1 text-xs"
                style={{ color: colors.mutedForeground }}
              >
                Election Results Viewing Platform
              </AppText>
            </View>
          </View>
          <AppText
            className="text-sm leading-5"
            style={{ color: colors.mutedForeground }}
          >
            Election Watch is a transparent, real-time election results viewing
            platform designed for the University of The Gambia. Our mission is
            to provide students with reliable access to electoral information
            across multiple student unions and elections.
          </AppText>
        </View>

        <View
          className="rounded-xl border p-4"
          style={{
            backgroundColor: colors.card,
            borderColor: colors.border,
          }}
        >
          <AppText
            className="mb-3 text-base"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            Our Mission
          </AppText>
          <AppText
            className="text-sm leading-5"
            style={{ color: colors.mutedForeground }}
          >
            We believe in transparent democratic processes. Election Watch
            enables students to view election results, candidate information,
            and electoral announcements with clarity and ease. Our platform
            works online and offline, ensuring access to critical election
            information at all times.
          </AppText>
        </View>

        <View
          className="rounded-xl border p-4"
          style={{
            backgroundColor: colors.card,
            borderColor: colors.border,
          }}
        >
          <AppText
            className="mb-3 text-base"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            Key Features
          </AppText>
          <View style={{ gap: 10 }}>
            {FEATURES.map((feature) => (
              <View key={feature} className="flex-row items-start gap-2">
                <View
                  className="mt-1.5 shrink-0 rounded-full"
                  style={{
                    width: 6,
                    height: 6,
                    backgroundColor: bulletColor,
                  }}
                />
                <AppText
                  className="min-w-0 flex-1 text-sm leading-5"
                  style={{ color: colors.mutedForeground }}
                >
                  {feature}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        <View
          className="rounded-xl border p-4"
          style={{
            backgroundColor: colors.card,
            borderColor: colors.border,
          }}
        >
          <AppText
            className="mb-3 text-base"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            Crafted With Care
          </AppText>
          <View style={{ gap: 12 }}>
            <View>
              <AppText
                className="text-sm"
                style={{
                  fontFamily: "PlusJakartaSans_500Medium",
                  color: colors.foreground,
                }}
              >
                Built by
              </AppText>
              <AppText
                className="mt-0.5 text-sm"
                style={{ color: colors.mutedForeground }}
              >
                Alassan Saine
              </AppText>
            </View>
            <View>
              <AppText
                className="text-sm"
                style={{
                  fontFamily: "PlusJakartaSans_500Medium",
                  color: colors.foreground,
                }}
              >
                Sponsored by
              </AppText>
              <AppText
                className="mt-0.5 text-sm"
                style={{ color: colors.mutedForeground }}
              >
                Assanlaye
              </AppText>
            </View>
            <AppText
              className="pt-1 text-xs leading-5"
              style={{ color: colors.mutedForeground }}
            >
              Election Watch is an independent project dedicated to fostering
              transparency and civic engagement within the University of The
              Gambia community.
            </AppText>
          </View>
        </View>

        <View
          className="rounded-xl border p-4"
          style={{
            backgroundColor: colors.card,
            borderColor: colors.border,
          }}
        >
          <AppText
            className="mb-3 text-base"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            Questions or Feedback?
          </AppText>
          <AppText
            className="text-sm leading-5"
            style={{ color: colors.mutedForeground }}
          >
            Visit our FAQ section or submit your questions through the app menu
            to help us improve Election Watch.
          </AppText>
          <Pressable
            onPress={() => router.push("/faq")}
            className="mt-4 items-center rounded-xl py-3.5"
            style={{ backgroundColor: BrandColors.electionNavy }}
          >
            <AppText
              className="text-sm"
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                color: "#ffffff",
              }}
            >
              Go to FAQ
            </AppText>
          </Pressable>
        </View>
        </ContentShell>
      </ScrollView>
    </View>
  );
}
