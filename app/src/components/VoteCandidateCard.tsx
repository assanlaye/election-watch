import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Eye } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { resolveCandidatePhoto } from "@/constants/images";
import type { Candidate } from "@/data/types";

type Props = {
  candidate: Candidate;
  peers: Candidate[];
  onVote: () => void;
  onView: () => void;
};

/**
 * Full-bleed photo ballot card — name/party over image, Vote (solid) + View (outline).
 */
export function VoteCandidateCard({
  candidate,
  onVote,
  onView,
}: Props) {
  return (
    <View
      style={{
        height: 340,
        borderRadius: 20,
        overflow: "hidden",
        backgroundColor: "#1a1a1a",
      }}
    >
      <Image
        source={resolveCandidatePhoto(candidate.photo)}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        contentFit="cover"
        contentPosition="top"
      />

      <LinearGradient
        colors={[
          "transparent",
          "rgba(0,0,0,0.35)",
          "rgba(0,0,0,0.78)",
          "rgba(0,0,0,0.92)",
        ]}
        locations={[0.35, 0.55, 0.78, 1]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: "62%",
        }}
      />

      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          paddingHorizontal: 16,
          paddingBottom: 16,
          gap: 14,
        }}
      >
        <View style={{ gap: 4 }}>
          <AppText
            numberOfLines={2}
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              fontSize: 24,
              color: "#ffffff",
              letterSpacing: -0.3,
            }}
          >
            {candidate.name}
          </AppText>
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              fontSize: 12,
              color: "rgba(255,255,255,0.88)",
              letterSpacing: 1.2,
              textTransform: "uppercase",
            }}
          >
            {candidate.party}
          </AppText>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={onVote}
            accessibilityRole="button"
            accessibilityLabel={`Vote for ${candidate.name}`}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 999,
              paddingVertical: 11,
              paddingHorizontal: 14,
              backgroundColor: "#ffffff",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 14,
                color: "#0f1729",
              }}
            >
              Vote
            </AppText>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                backgroundColor: "#0f1729",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Check size={13} color="#ffffff" strokeWidth={3} />
            </View>
          </Pressable>

          <Pressable
            onPress={onView}
            accessibilityRole="button"
            accessibilityLabel={`View ${candidate.name}`}
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              borderRadius: 999,
              paddingVertical: 11,
              paddingHorizontal: 14,
              borderWidth: 1.5,
              borderColor: "rgba(255,255,255,0.95)",
              backgroundColor: "transparent",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 14,
                color: "#ffffff",
              }}
            >
              View
            </AppText>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                borderWidth: 1.5,
                borderColor: "rgba(255,255,255,0.95)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Eye size={12} color="#ffffff" strokeWidth={2.5} />
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
