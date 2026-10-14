import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/AppText";
import { BrandColors } from "@/constants/themeColors";

type CountdownParts = {
  hours: string;
  minutes: string;
  seconds: string;
  closed: boolean;
};

function getCountdownParts(closesAt: Date, now: Date): CountdownParts {
  const diff = closesAt.getTime() - now.getTime();
  if (diff <= 0) {
    return {
      hours: "00",
      minutes: "00",
      seconds: "00",
      closed: true,
    };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return {
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    closed: false,
  };
}

export function LiveElectionCard({
  union,
  year,
  onVote,
}: {
  union: string;
  year: string;
  onVote?: () => void;
}) {
  // Demo close: 6 hours + random minutes/seconds from mount.
  const closeDate = useMemo(() => {
    const minutes = Math.floor(Math.random() * 60);
    const seconds = Math.floor(Math.random() * 60);
    return new Date(
      Date.now() + (6 * 3600 + minutes * 60 + seconds) * 1000,
    );
  }, []);
  const [parts, setParts] = useState(() =>
    getCountdownParts(closeDate, new Date()),
  );

  useEffect(() => {
    const tick = () => setParts(getCountdownParts(closeDate, new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [closeDate]);

  const units = [
    { label: "Hours", value: parts.hours },
    { label: "Minutes", value: parts.minutes },
    { label: "Seconds", value: parts.seconds },
  ];

  return (
    <View
      style={{
        width: "100%",
        backgroundColor: BrandColors.electionNavy,
        borderRadius: 20,
        padding: 18,
        gap: 14,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
          <AppText
            numberOfLines={1}
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              fontSize: 18,
              color: "#ffffff",
            }}
          >
            {union} {year}
          </AppText>
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_500Medium",
              fontSize: 15,
              color: "#A8C5FF",
            }}
          >
            {parts.closed ? "Voting has ended" : "Closes in"}
          </AppText>
        </View>

        <Pressable
          onPress={parts.closed ? undefined : onVote}
          disabled={parts.closed}
          accessibilityRole="button"
          accessibilityLabel="Vote"
        >
          <View
            style={{
              backgroundColor: parts.closed ? "#C5CBD6" : "#FFFFFF",
              borderRadius: 999,
              paddingVertical: 11,
              paddingHorizontal: 22,
              minWidth: 96,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_700Bold",
                fontSize: 16,
                color: parts.closed ? "#6B7280" : BrandColors.electionNavy,
                includeFontPadding: false,
              }}
            >
              Vote
            </AppText>
          </View>
        </Pressable>
      </View>

      <View
        style={{
          flexDirection: "row",
          alignItems: "stretch",
          borderTopWidth: 1,
          borderTopColor: "rgba(255,255,255,0.15)",
          paddingTop: 12,
        }}
      >
        {units.map((unit, index) => (
          <View
            key={unit.label}
            style={{
              flex: 1,
              alignItems: "center",
              borderLeftWidth: index === 0 ? 0 : 1,
              borderLeftColor: "rgba(255,255,255,0.15)",
            }}
          >
            <AppText
              style={{
                fontFamily: "PlusJakartaSans_800ExtraBold",
                fontSize: 28,
                lineHeight: 34,
                color: "#ffffff",
              }}
            >
              {unit.value}
            </AppText>
            <AppText
              numberOfLines={1}
              style={{
                fontFamily: "PlusJakartaSans_600SemiBold",
                fontSize: 13,
                letterSpacing: 0.2,
                color: "#A8C5FF",
                marginTop: 4,
              }}
            >
              {unit.label}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}
