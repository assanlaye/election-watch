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
      "Election Watch is the campus elections app for the University of The Gambia. You can browse candidates and parties, cast your ballot when voting is open, follow live and final results, and read electoral announcements — across student unions.",
  },
  {
    question: "How do I vote?",
    answer:
      "Sign in with your student account when voting is open. Open the Vote flow from Home (or the floating nav), review each position, select your preferred candidates, and submit your ballot. You can only vote once per election you are eligible for.",
  },
  {
    question: "How do I view election results?",
    answer:
      'Open the "Results" tab in the bottom menu. Choose the union and year to see vote counts, percentages, and winners once results are released or while live tallies are available.',
  },
  {
    question: "What information can I find about candidates?",
    answer:
      "Candidate profiles include name, position, party, and manifesto. Use the Candidates tab (or home shortcuts) to explore the full slate before you vote.",
  },
  {
    question: "How often are results updated?",
    answer:
      "During live counting, tallies refresh as the Electoral Commission publishes updates. Final results stay available after the election closes. Check Results for the latest standings.",
  },
  {
    question: "Can I use Election Watch for multiple unions?",
    answer:
      "Yes. Switch unions from the selector on Home to browse candidates, vote (when eligible), and view results for each supported student union.",
  },
  {
    question: "How are results published?",
    answer:
      "Election Watch shows campus-wide results for each position as they are released by the Electoral Commission. Totals are aggregated for the whole university — there are no physical polling-station breakdowns in the app.",
  },
  {
    question: "How do I access announcements?",
    answer:
      'Tap the bell icon in the top header, or use the "Latest Announcements" card on Home, for notices and updates from election organizers.',
  },
  {
    question: "Is my ballot private?",
    answer:
      "Sign-in confirms you are eligible to vote. Your individual ballot choices are not shown on a public profile. The app shows candidates and aggregate results — not who voted for whom.",
  },
  {
    question: "Why can't I see some unions or vote yet?",
    answer:
      "A union may be upcoming, closed, or not yet scheduled. Voting only appears when an election is open and you are eligible. Check back or select the active union (for example UTGSU) from Home.",
  },
  {
    question: "How do I install the app on my device?",
    answer:
      "Open Election Watch in your mobile browser and use Add to Home Screen / Install when prompted (PWA), or use the shared install link for your device. Once installed, you can open the full elections experience from your home screen.",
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
