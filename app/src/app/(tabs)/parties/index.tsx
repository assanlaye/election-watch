import { useMemo, useState } from "react";
import { Image, Pressable, ScrollView, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Search } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";

type PartyItem = {
  id: string;
  name: string;
  shortName: string;
  logo?: number;
  placeholderBg?: string;
  placeholderText?: string;
};

const FIXED_PARTIES: PartyItem[] = [
  {
    id: "alliance",
    name: "Alliance",
    shortName: "ALLIANCE",
    logo: images.allianceLogo,
  },
  {
    id: "coalition",
    name: "Coalition",
    shortName: "COALITION",
    placeholderBg: BrandColors.coalition,
    placeholderText: "Coalition",
  },
];

const EXCLUDED_PARTY_NAMES = new Set(["independent"]);

const toShortName = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].toUpperCase();
  return words
    .map((word) => word[0])
    .join("")
    .toUpperCase();
};

function chunk<T>(items: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

export default function PartiesScreen() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const { colors } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const {
    data: { candidates },
  } = usePublicAppData();

  const parties = useMemo(() => {
    const map = new Map<string, PartyItem>();

    for (const party of FIXED_PARTIES) {
      map.set(party.name.toLowerCase(), party);
    }

    for (const candidate of candidates) {
      const partyName = (candidate.party || "Independent").trim();
      if (!partyName) continue;
      const key = partyName.toLowerCase();
      if (EXCLUDED_PARTY_NAMES.has(key)) continue;
      if (map.has(key)) continue;
      map.set(key, {
        id: key.replace(/[^a-z0-9]+/g, "-"),
        name: partyName,
        shortName: toShortName(partyName),
      });
    }

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }, [candidates]);

  const filteredParties = useMemo(() => {
    const trimmedQuery = query.trim().toLowerCase();
    if (!trimmedQuery) return parties;
    return parties.filter(
      (party) =>
        party.name.toLowerCase().includes(trimmedQuery) ||
        party.shortName.toLowerCase().includes(trimmedQuery),
    );
  }, [parties, query]);

  const summaryText =
    query.trim().length === 0
      ? `Showing all ${parties.length} Political Parties`
      : `Showing ${filteredParties.length} of ${parties.length} Political Parties`;

  const rows = chunk(filteredParties, 3);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: navClearance }}>
        <ContentShell>
        <View className="px-4 pt-6">
          <AppText
            className="text-2xl tracking-tight"
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              color: colors.foreground,
            }}
          >
            Political Parties
          </AppText>

          <View
            className="mt-4 rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: colors.card,
              borderColor: colors.border,
            }}
          >
            <View className="flex-row items-center gap-2.5">
              <Search size={18} color={colors.mutedForeground} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search political parties"
                placeholderTextColor={colors.mutedForeground}
                className="h-10 flex-1 text-base"
                style={{
                  color: colors.foreground,
                  fontFamily: "PlusJakartaSans_400Regular",
                }}
              />
            </View>
          </View>

          <AppText
            className="mt-4 text-base"
            style={{
              fontFamily: "PlusJakartaSans_600SemiBold",
              color: colors.foreground,
            }}
          >
            {summaryText}
          </AppText>

          <View className="mt-5" style={{ gap: 28 }}>
            {rows.map((row, rowIndex) => (
              <View key={rowIndex} className="flex-row" style={{ gap: 16 }}>
                {row.map((party) => (
                  <Pressable
                    key={party.id}
                    onPress={() => router.push(`/parties/${party.id}`)}
                    className="items-center gap-2.5"
                    style={{ flex: 1 }}
                  >
                    <View
                      className="overflow-hidden rounded-full border"
                      style={{
                        width: 88,
                        height: 88,
                        borderColor: colors.border,
                        backgroundColor: colors.card,
                      }}
                    >
                      {party.logo ? (
                        <Image
                          source={party.logo}
                          style={{ width: "100%", height: "100%" }}
                          resizeMode="contain"
                        />
                      ) : (
                        <View
                          className="h-full w-full items-center justify-center"
                          style={{
                            backgroundColor:
                              party.placeholderBg || "transparent",
                          }}
                        >
                          <AppText
                            className="px-2 text-center text-xs"
                            style={{
                              fontFamily: "PlusJakartaSans_700Bold",
                              color: party.placeholderBg
                                ? "#ffffff"
                                : colors.foreground,
                            }}
                          >
                            {party.placeholderText || party.shortName}
                          </AppText>
                        </View>
                      )}
                    </View>
                    <AppText
                      className="text-center text-sm leading-tight"
                      style={{
                        fontFamily: "PlusJakartaSans_600SemiBold",
                        color: colors.foreground,
                      }}
                    >
                      {party.shortName}
                    </AppText>
                  </Pressable>
                ))}
                {row.length < 3
                  ? Array.from({ length: 3 - row.length }).map((_, i) => (
                      <View key={`pad-${i}`} style={{ flex: 1 }} />
                    ))
                  : null}
              </View>
            ))}
          </View>

          {filteredParties.length === 0 ? (
            <View
              className="mt-8 rounded-xl border px-4 py-3.5"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <AppText
                className="text-base"
                style={{ color: colors.mutedForeground }}
              >
                No political parties match your search.
              </AppText>
            </View>
          ) : null}
        </View>
        </ContentShell>
      </ScrollView>
    </View>
  );
}
