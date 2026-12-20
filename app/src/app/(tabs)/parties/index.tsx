import { useMemo, useState } from "react";
import { ICON_STROKE } from "@/constants/icons";
import { Image, Pressable, ScrollView, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Search, X } from "lucide-react-native";

import { AppText } from "@/components/AppText";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { ContentShell } from "@/components/ContentShell";
import { absolutePhotoUri, images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import {
  isForeignPartyForUnion,
  isUtgsuUnion,
} from "@/lib/electionIsolation";
import { getPartyColor } from "@/lib/partyColors";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useThemeColors } from "@/hooks/useThemeColors";

type PartyLogo = number | { uri: string };

type PartyItem = {
  id: string;
  name: string;
  shortName: string;
  logo?: PartyLogo;
  placeholderBg?: string;
  placeholderText?: string;
};

const FIXED_UTGSU_PARTIES: PartyItem[] = [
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
    logo: images.teamSalvationLogo,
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

/** Local bundled logos — API camps often ship without logoDataUrl. */
function localPartyLogo(
  name: string,
  shortName?: string,
  id?: string,
): number | undefined {
  const hay = `${name} ${shortName ?? ""} ${id ?? ""}`.toLowerCase();
  if (hay.includes("alliance")) return images.allianceLogo;
  if (hay.includes("coalition")) return images.teamSalvationLogo;
  const key = name.trim().toLowerCase();
  return FIXED_UTGSU_PARTIES.find((p) => p.name.toLowerCase() === key)?.logo as
    | number
    | undefined;
}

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
  const [searchFocused, setSearchFocused] = useState(false);
  const { colors, isDark } = useThemeColors();
  const navClearance = useFloatingNavClearance();
  const {
    data: { candidates, partyCamps, electionType },
    awaitingElection,
    refresh,
  } = usePublicAppData();
  const { refreshControl } = usePullToRefresh(refresh);

  const parties = useMemo(() => {
    const map = new Map<string, PartyItem>();
    const isUtgsu = isUtgsuUnion(electionType);

    // Prefer camps from the active election only (never cross-family).
    for (const camp of partyCamps.filter((c) => c.isActive !== false)) {
      if (isForeignPartyForUnion(electionType, camp.name)) continue;
      const key = camp.name.toLowerCase();
      // Bundled logos (Alliance/Coalition) win. Otherwise, if we know a brand
      // color, skip the API "logo" — associations often get a 1×1 transparent PNG.
      const local = localPartyLogo(camp.name, camp.shortName, camp.id);
      const brandColor =
        getPartyColor(camp.name) ||
        getPartyColor(camp.shortName) ||
        camp.color ||
        undefined;
      const logo: PartyLogo | undefined = local
        ? local
        : !brandColor && camp.logoDataUrl
          ? { uri: absolutePhotoUri(camp.logoDataUrl) }
          : undefined;
      map.set(key, {
        id: camp.id,
        name: camp.name,
        shortName: camp.shortName || toShortName(camp.name),
        logo,
        placeholderBg: brandColor,
        placeholderText: camp.shortName || camp.name,
      });
    }

    // UTGSU offline fallback only — associations never invent Alliance/Coalition.
    // Do not invent parties while the selected election is still loading.
    if (isUtgsu && map.size === 0 && !awaitingElection) {
      for (const party of FIXED_UTGSU_PARTIES) {
        map.set(party.name.toLowerCase(), party);
      }
    }

    for (const candidate of candidates) {
      const partyName = (candidate.party || "Independent").trim();
      if (!partyName) continue;
      const key = partyName.toLowerCase();
      if (EXCLUDED_PARTY_NAMES.has(key)) continue;
      if (isForeignPartyForUnion(electionType, partyName)) continue;
      if (map.has(key)) continue;
      const color = getPartyColor(partyName) || undefined;
      map.set(key, {
        id: key.replace(/[^a-z0-9]+/g, "-"),
        name: partyName,
        shortName: toShortName(partyName),
        logo: localPartyLogo(partyName),
        placeholderBg: color,
        placeholderText: toShortName(partyName),
      });
    }

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }, [awaitingElection, candidates, electionType, partyCamps]);

  const filteredParties = useMemo(() => {
    const trimmedQuery = query.trim().toLowerCase();
    if (!trimmedQuery) return parties;
    return parties.filter(
      (party) =>
        party.name.toLowerCase().includes(trimmedQuery) ||
        party.shortName.toLowerCase().includes(trimmedQuery),
    );
  }, [parties, query]);

  const summaryText = awaitingElection
    ? "Loading parties…"
    : query.trim().length === 0
      ? `Showing all ${parties.length} Political Parties`
      : `Showing ${filteredParties.length} of ${parties.length} Political Parties`;

  const rows = chunk(filteredParties, 3);

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: navClearance }}
        refreshControl={refreshControl}
      >
        <ContentShell>
        <View className="px-4 pt-3">
          <AppText
            className="text-2xl tracking-tight"
            style={{
              fontFamily: "Manrope_700Bold",
              color: colors.foreground,
            }}
          >
            Political Parties
          </AppText>

          <View
            className="mt-2.5"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              borderRadius: 980,
              paddingLeft: 16,
              paddingRight: 8,
              paddingVertical: 4,
              minHeight: 52,
              backgroundColor: searchFocused
                ? isDark
                  ? "rgba(255,255,255,0.06)"
                  : "#F5F6F8"
                : isDark
                  ? colors.muted
                  : "#EEF0F4",
              borderWidth: 1.5,
              borderColor: searchFocused
                ? colors.primary
                : "transparent",
            }}
          >
            <Search
              size={18}
              color={
                searchFocused ? colors.primary : colors.mutedForeground
              }
              strokeWidth={ICON_STROKE}
            />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder="Search political parties"
              placeholderTextColor={colors.mutedForeground}
              autoCorrect={false}
              returnKeyType="search"
              style={{
                flex: 1,
                fontFamily: "Manrope_500Medium",
                fontSize: 16,
                color: colors.foreground,
                paddingVertical: 10,
                paddingHorizontal: 0,
              }}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery("")}
                hitSlop={8}
                accessibilityLabel="Clear search"
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: isDark ? colors.elevated : "#FFFFFF",
                }}
              >
                <X size={16} color={colors.mutedForeground} strokeWidth={ICON_STROKE} />
              </Pressable>
            ) : null}
          </View>

          <AppText
            className="mt-4 text-base"
            style={{
              fontFamily: "Manrope_600SemiBold",
              color: colors.foreground,
            }}
          >
            {summaryText}
          </AppText>

          <View className="mt-5" style={{ gap: 28 }}>
            {awaitingElection ? null : rows.map((row, rowIndex) => (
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
                              fontFamily: "Manrope_700Bold",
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
                        fontFamily: "Manrope_600SemiBold",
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

          {!awaitingElection && filteredParties.length === 0 ? (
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
