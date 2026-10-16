import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import {
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  MessageSquare,
} from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";

const FAQ_ITEMS = [
  {
    question: "What is Election Watch?",
    answer:
      "Election Watch is an election results viewing platform for the University of The Gambia. It provides real-time election results, candidate information, and electoral announcements across various student unions and elections.",
  },
  {
    question: "How do I view election results?",
    answer:
      'To view election results, navigate to the "Results" tab in the bottom menu. You can select the specific election union and year to see detailed results including vote counts, percentages, and winner information.',
  },
  {
    question: "What information can I find about candidates?",
    answer:
      "You can view candidate profiles including their name, position they are running for, party affiliation, and their manifesto. Access candidate information through the Candidates tab to see detailed profiles and campaign promises.",
  },
  {
    question: "How often are results updated?",
    answer:
      "Results are updated periodically throughout the election period to ensure accuracy. Check back regularly for the latest updates on the Results page. The exact update frequency may vary based on election procedures.",
  },
  {
    question: "Can I view results for multiple unions?",
    answer:
      "Yes, Election Watch supports results for multiple student unions including UTGSU and others. You can select different unions from the dropdown menu on the home page to view their respective results and candidate listings.",
  },
  {
    question: "How are results published?",
    answer:
      "Election Watch shows campus-wide results for each position as they are released by the Electoral Commission. Totals are aggregated for the whole university — there are no physical polling-station breakdowns in the app.",
  },
  {
    question: "How do I access announcements?",
    answer:
      'Tap the bell icon in the top header, or use the "Latest Announcements" card on Home, to stay updated on important election-related news, notices, and updates from election organizers.',
  },
  {
    question: "Is my data secure on this platform?",
    answer:
      "Election Watch is designed with security and privacy in mind. The app works both online and offline (with cached data) to ensure you can access results even without an active internet connection. Your viewing activity is not tracked or stored.",
  },
  {
    question: "Why can't I see results for some unions yet?",
    answer:
      "Some unions may not be available because their elections are coming soon or are not yet scheduled. Check back later or select UTGSU which is currently the active election with available results.",
  },
  {
    question: "How do I install the app on my device?",
    answer:
      "Use the Expo / APK build shared for Election Watch to install it on your phone. Once installed, you can open election results directly from your home screen.",
  },
];

export default function FaqScreen() {
  const router = useRouter();
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [askOpen, setAskOpen] = useState(false);
  const [questionEmail, setQuestionEmail] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const canSubmit =
    questionEmail.trim().length > 0 && questionText.trim().length > 0;

  const handleSubmitQuestion = () => {
    if (!canSubmit) return;
    setSubmitted(true);
    setTimeout(() => {
      setQuestionEmail("");
      setQuestionText("");
      setSubmitted(false);
      setAskOpen(false);
    }, 1600);
  };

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
          FAQ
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
            gap: 12,
          }}
        >
        {FAQ_ITEMS.map((item, index) => {
          const open = openIndex === index;
          return (
            <View
              key={item.question}
              className="overflow-hidden rounded-xl border"
              style={{
                borderColor: colors.border,
                backgroundColor: open ? colors.muted : colors.card,
              }}
            >
              <Pressable
                onPress={() => setOpenIndex(open ? null : index)}
                className="flex-row items-center gap-3 px-4 py-4"
              >
                <AppText
                  className="min-w-0 flex-1 text-sm"
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
                    color: colors.foreground,
                  }}
                >
                  {item.question}
                </AppText>
                {open ? (
                  <ChevronUp size={18} color={colors.mutedForeground} />
                ) : (
                  <ChevronDown size={18} color={colors.mutedForeground} />
                )}
              </Pressable>
              {open ? (
                <View className="px-4 pb-4">
                  <AppText
                    className="text-sm leading-5"
                    style={{ color: colors.mutedForeground }}
                  >
                    {item.answer}
                  </AppText>
                </View>
              ) : null}
            </View>
          );
        })}

        <View className="mt-6 gap-4 pb-6">
          <AppText
            className="text-xs uppercase"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              letterSpacing: 2.2,
              color: colors.mutedForeground,
            }}
          >
            Didn&apos;t find your answer?
          </AppText>

          <Pressable
            onPress={() => setAskOpen(true)}
            className="flex-row items-center justify-center gap-2 rounded-xl py-4"
            style={{ backgroundColor: BrandColors.electionNavy }}
          >
            <MessageSquare size={20} color="#ffffff" />
            <AppText
              className="text-sm"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: "#ffffff",
              }}
            >
              ASK A QUESTION
            </AppText>
          </Pressable>
        </View>
        </ContentShell>
      </ScrollView>

      <Modal
        visible={askOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAskOpen(false)}
      >
        <Pressable
          className="flex-1 justify-center bg-black/50 px-4"
          onPress={() => setAskOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="rounded-xl border p-4"
            style={{
              backgroundColor: colors.card,
              borderColor: colors.border,
            }}
          >
            <AppText
              className="mb-4 text-lg"
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                color: colors.foreground,
              }}
            >
              Ask Your Question
            </AppText>

            <AppText
              className="text-sm"
              style={{
                fontFamily: "PlusJakartaSans_500Medium",
                color: colors.foreground,
              }}
            >
              Email
            </AppText>
            <TextInput
              value={questionEmail}
              onChangeText={setQuestionEmail}
              placeholder="your.email@example.com"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="email-address"
              autoCapitalize="none"
              className="mt-1 rounded-lg border px-3 py-3 text-base"
              style={{
                borderColor: colors.border,
                backgroundColor: colors.background,
                color: colors.foreground,
                fontFamily: "PlusJakartaSans_400Regular",
              }}
            />

            <AppText
              className="mt-4 text-sm"
              style={{
                fontFamily: "PlusJakartaSans_500Medium",
                color: colors.foreground,
              }}
            >
              Your Question
            </AppText>
            <TextInput
              value={questionText}
              onChangeText={setQuestionText}
              placeholder="Write your question here..."
              placeholderTextColor={colors.mutedForeground}
              multiline
              textAlignVertical="top"
              className="mt-1 rounded-lg border px-3 py-3 text-base"
              style={{
                minHeight: 120,
                borderColor: colors.border,
                backgroundColor: colors.background,
                color: colors.foreground,
                fontFamily: "PlusJakartaSans_400Regular",
              }}
            />

            <Pressable
              onPress={handleSubmitQuestion}
              disabled={!canSubmit || submitted}
              className="mt-4 items-center rounded-lg py-3.5"
              style={{
                backgroundColor: BrandColors.electionNavy,
                opacity: !canSubmit || submitted ? 0.5 : 1,
              }}
            >
              <AppText
                className="text-sm"
                style={{
                  fontFamily: "PlusJakartaSans_600SemiBold",
                  color: "#ffffff",
                }}
              >
                {submitted
                  ? "Thank you! Your question has been sent."
                  : "Submit Question"}
              </AppText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
