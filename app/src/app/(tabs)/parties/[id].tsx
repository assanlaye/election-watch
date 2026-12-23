import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChevronRight, Mail, Phone, Globe } from "lucide-react-native";
import Svg, { Path } from "react-native-svg";

import { AppText } from "@/components/AppText";
import { BackButton } from "@/components/BackButton";
import { useFloatingNavClearance } from "@/components/BottomNav";
import { CandidateCard } from "@/components/CandidateCard";
import { PartyLogo } from "@/components/PartyLogo";
import { absolutePhotoUri, images, resolveCandidatePhoto } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import { usePublicAppData } from "@/hooks/usePublicAppData";
import { useThemeColors } from "@/hooks/useThemeColors";
import { getPartyColor } from "@/lib/partyColors";
import { getPositionRank } from "@/lib/positions";

type PartyTab = "info" | "candidates" | "contacts";

type PartyContact = {
  label: string;
  value: string;
  href?: string;
  icon: "mail" | "phone" | "web" | "whatsapp";
};

function WhatsAppIcon({
  size = 20,
  color = "#25D366",
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill={color}
        d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.79 14.24c-.24.68-1.4 1.25-1.93 1.33-.49.07-1.11.1-1.79-.11-.41-.13-.94-.31-1.61-.6-2.84-1.23-4.69-4.1-4.83-4.29-.14-.19-1.13-1.5-1.13-2.86 0-1.36.71-2.03.96-2.31.25-.28.54-.35.72-.35h.52c.17 0 .39-.06.61.47.24.56.81 1.97.88 2.11.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.17-.3.37-.42.5-.14.14-.29.29-.12.56.17.28.75 1.23 1.6 2 .69.62 1.28.82 1.56.92.28.1.44.08.6-.05.17-.14.71-.83.9-1.11.19-.28.38-.23.64-.14.26.1 1.66.78 1.94.92.28.14.47.21.54.33.07.12.07.69-.17 1.37z"
      />
    </Svg>
  );
}

function withAlpha(hex: string, alpha: number) {
  const normalized = hex.replace("#", "");
  if (normalized.length !== 6) return hex;
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function normalizeRouteId(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim().toLowerCase();
}

type PartyDetailItem = {
  id: string;
  name: string;
  shortName: string;
  motto: string;
  color: string;
  logo?: number;
  /** Uploaded in the admin; may turn out to be blank. */
  logoUri?: string;
  logoGallery?: number[];
  placeholderBg?: string;
  placeholderText?: string;
  matchNames: string[];
  contacts: PartyContact[];
};

const PARTY_DETAILS: Record<string, PartyDetailItem> = {
  alliance: {
    id: "alliance",
    name: "UTG INTER-SCHOOL ALLIANCE FOR CHANGE",
    shortName: "Alliance",
    motto: "Securing students' Unionism for the common good",
    color: BrandColors.alliance,
    logo: images.allianceLogo,
    matchNames: ["alliance"],
    contacts: [
      {
        label: "Email",
        value: "allianceutg@gmail.com",
        href: "mailto:allianceutg@gmail.com",
        icon: "mail",
      },
      {
        label: "Phone",
        value: "+220 83 5020099",
        href: "tel:+220835020099",
        icon: "phone",
      },
      {
        label: "Phone",
        value: "+220 83 3776490",
        href: "tel:+220833776490",
        icon: "phone",
      },
      {
        label: "Phone",
        value: "+220 83 3667037",
        href: "tel:+220833667037",
        icon: "phone",
      },
      {
        label: "WhatsApp Community",
        value: "Alliance Big Family",
        href: "https://chat.whatsapp.com/Km6SkEFv1BMDtBVwyU3vgd?mode=gi_t",
        icon: "whatsapp",
      },
      {
        label: "Website",
        value: "utginterschoolalliance.lovable.app",
        href: "https://utginterschoolalliance.lovable.app/",
        icon: "web",
      },
    ],
  },
  coalition: {
    id: "coalition",
    name: "THE SOLUTIONIST-SALVATION COALITION (THE COALITION)",
    shortName: "Coalition",
    motto: "United voices for practical student leadership",
    color: BrandColors.coalition,
    logoGallery: [images.teamSalvationLogo, images.solutionistLogo],
    matchNames: ["coalition", "the coalition"],
    contacts: [
      {
        label: "Campaign Email",
        value: "coalition@utgsu.gm",
        href: "mailto:coalition@utgsu.gm",
        icon: "mail",
      },
      {
        label: "Campaign Hotline",
        value: "+220 300 2002",
        href: "tel:+2203002002",
        icon: "phone",
      },
      {
        label: "Social / Updates",
        value: "@CoalitionUTG",
        href: "https://www.instagram.com/",
        icon: "web",
      },
    ],
  },
};

function matchesParty(candidateParty: string, party: PartyDetailItem) {
  const key = candidateParty.trim().toLowerCase();
  return (
    party.matchNames.includes(key) ||
    key === party.shortName.toLowerCase() ||
    key === party.id
  );
}

export default function PartyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, isDark } = useThemeColors();
  const accent = colors.primary;
  const tabColor = isDark ? "#ffffff" : accent;
  const navClearance = useFloatingNavClearance();
  const {
    data: { candidates, partyCamps, electionType },
  } = usePublicAppData();
  const [activeTab, setActiveTab] = useState<PartyTab>("info");

  const partyId = normalizeRouteId(id);
  const isUtgsu = (electionType || "").trim().toUpperCase() === "UTGSU";

  const party = useMemo(() => {
    // Alliance/Coalition marketing catalog is UTGSU-only — never attach to associations.
    const catalog = isUtgsu ? PARTY_DETAILS[partyId] : undefined;
    if (catalog) return catalog;

    const camp = partyCamps.find((item) => {
      const idMatch = item.id.toLowerCase() === partyId;
      const nameSlug = item.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      const shortSlug = (item.shortName || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      return idMatch || nameSlug === partyId || shortSlug === partyId;
    });
    if (camp) {
      const fromCatalog = isUtgsu
        ? PARTY_DETAILS[camp.id.toLowerCase()] ??
          Object.values(PARTY_DETAILS).find((entry) =>
            entry.matchNames.some(
              (n) =>
                camp.name.toLowerCase() === n ||
                (camp.shortName || "").toLowerCase() === n,
            ),
          )
        : undefined;
      const color =
        fromCatalog?.color ?? getPartyColor(camp.name) ?? camp.color;
      return {
        id: camp.id,
        name: fromCatalog?.name ?? camp.name,
        shortName: fromCatalog?.shortName ?? camp.shortName ?? camp.name,
        motto: fromCatalog?.motto ?? camp.motto,
        color,
        logo: fromCatalog?.logo,
        logoGallery: fromCatalog?.logoGallery,
        logoUri: camp.logoDataUrl
          ? absolutePhotoUri(camp.logoDataUrl)
          : undefined,
        // Same coloured circle as the Parties list.
        placeholderBg: color,
        placeholderText: camp.shortName || camp.name,
        matchNames: fromCatalog?.matchNames ?? [
          camp.name.toLowerCase(),
          camp.shortName.toLowerCase(),
        ],
        contacts: fromCatalog?.contacts ?? [],
      } satisfies PartyDetailItem;
    }

    const fromCandidates = candidates.find(
      (c) =>
        (c.party || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") ===
        partyId,
    );
    if (fromCandidates?.party) {
      const name = fromCandidates.party.trim();
      const fromCatalog = isUtgsu ? PARTY_DETAILS[partyId] : undefined;
      return {
        id: partyId,
        name: fromCatalog?.name ?? name,
        shortName: fromCatalog?.shortName ?? name,
        motto: fromCatalog?.motto ?? "Student leadership for campus progress",
        color:
          fromCatalog?.color ??
          getPartyColor(name) ??
          BrandColors.electionNavy,
        logo: fromCatalog?.logo,
        logoGallery: fromCatalog?.logoGallery,
        matchNames: fromCatalog?.matchNames ?? [name.toLowerCase()],
        contacts: fromCatalog?.contacts ?? [],
      } satisfies PartyDetailItem;
    }

    return null;
  }, [candidates, electionType, isUtgsu, partyCamps, partyId]);

  const partyCandidates = useMemo(() => {
    if (!party) return [];
    return candidates
      .filter((c) => matchesParty(c.party || "", party))
      .sort((a, b) => {
        const rankDelta = getPositionRank(a.position) - getPositionRank(b.position);
        if (rankDelta !== 0) return rankDelta;
        return b.votes - a.votes;
      });
  }, [candidates, party]);

  const flagBearer = partyCandidates.find((c) => c.position === "President");

  const underlineStyle = (width: number) => ({
    position: "absolute" as const,
    bottom: 0,
    left: "50%" as const,
    marginLeft: -(width / 2),
    width,
    height: 4,
    borderTopLeftRadius: 999,
    borderTopRightRadius: 999,
    backgroundColor: tabColor,
  });

  if (!party) {
    return (
      <View
        className="flex-1 items-center justify-center px-4"
        style={{ backgroundColor: colors.background }}
      >
        <AppText
          className="text-base"
          style={{ color: colors.mutedForeground }}
        >
          Party not found
        </AppText>
        <Pressable
          onPress={() => router.replace("/parties")}
          className="mt-4 rounded-lg border px-4 py-2.5"
          style={{ borderColor: colors.border }}
        >
          <AppText
            className="text-sm"
            style={{
              fontFamily: "Manrope_600SemiBold",
              color: colors.foreground,
            }}
          >
            Back to Parties
          </AppText>
        </Pressable>
      </View>
    );
  }

  const logoPlaceholder = (
    <View
      className="h-full w-full items-center justify-center"
      style={{ backgroundColor: party.placeholderBg || colors.card }}
    >
      <AppText
        className="px-3 text-center text-2xl"
        style={{
          fontFamily: "Manrope_700Bold",
          color: party.placeholderBg ? "#ffffff" : colors.foreground,
        }}
      >
        {party.placeholderText || party.shortName.slice(0, 2)}
      </AppText>
    </View>
  );

  return (
    <View className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="border-b"
        style={{
          backgroundColor: colors.card,
          borderBottomColor: colors.border,
        }}
      >
        <View className="flex-row items-center gap-1 px-3 py-2">
          <BackButton
            onPress={() => router.replace("/parties")}
            accessibilityLabel="Back to parties"
          />
          <AppText
            className="min-w-0 flex-1 text-xl tracking-wide"
            numberOfLines={1}
            style={{
              fontFamily: "Manrope_600SemiBold",
              color: colors.foreground,
            }}
          >
            {party.shortName}
          </AppText>
        </View>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 28,
          paddingBottom: navClearance,
          gap: 28,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View className="items-center">
          {party.logoGallery && party.logoGallery.length > 0 ? (
            <View className="flex-row items-center justify-center gap-3.5">
              {party.logoGallery.map((logo, index) => (
                <View
                  key={`${party.id}-logo-${index}`}
                  className="overflow-hidden rounded-full border-4"
                  style={{
                    width: 112,
                    height: 112,
                    borderColor: colors.border,
                    backgroundColor: colors.card,
                  }}
                >
                  <Image
                    source={logo}
                    style={{ width: "100%", height: "100%" }}
                    resizeMode="contain"
                  />
                </View>
              ))}
            </View>
          ) : party.logo ? (
            <View
              className="overflow-hidden rounded-full border-4"
              style={{
                width: 152,
                height: 152,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              <Image
                source={party.logo}
                style={{ width: "100%", height: "100%" }}
                resizeMode="contain"
              />
            </View>
          ) : (
            <View
              className="overflow-hidden rounded-full border-4"
              style={{
                width: 152,
                height: 152,
                borderColor: colors.border,
                backgroundColor: colors.card,
              }}
            >
              {party.logoUri ? (
                <PartyLogo uri={party.logoUri} placeholder={logoPlaceholder} />
              ) : (
                logoPlaceholder
              )}
            </View>
          )}
        </View>

        <View
          className="flex-row border-b"
          style={{ borderBottomColor: colors.border }}
        >
          {(
            [
              ["info", "Info", 56],
              ["candidates", "Candidates", 100],
              ["contacts", "Contacts", 88],
            ] as const
          ).map(([tab, label, underlineWidth]) => {
            const active = activeTab === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                className="flex-1 items-center py-3.5"
              >
                <AppText
                  className="text-base"
                  style={{
                    fontFamily: "Manrope_600SemiBold",
                    color: active ? tabColor : colors.mutedForeground,
                  }}
                >
                  {label}
                </AppText>
                {active ? <View style={underlineStyle(underlineWidth)} /> : null}
              </Pressable>
            );
          })}
        </View>

        {activeTab === "info" ? (
          <View style={{ gap: 16 }}>
            {(
              [
                ["Party Name", party.name],
                ["Short Name", party.shortName],
                ["Motto", party.motto],
              ] as const
            ).map(([label, value]) => (
              <View
                key={label}
                className="rounded-xl border p-4"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  paddingVertical: 18,
                  paddingHorizontal: 16,
                }}
              >
                <AppText
                  className="text-sm uppercase"
                  style={{
                    fontFamily: "Manrope_600SemiBold",
                    letterSpacing: 1.2,
                    color: colors.mutedForeground,
                  }}
                >
                  {label}
                </AppText>
                <AppText
                  className="mt-2.5 text-base"
                  style={{
                    fontFamily: "Manrope_600SemiBold",
                    color: colors.foreground,
                  }}
                >
                  {value}
                </AppText>
              </View>
            ))}

            {flagBearer ? (
              <View
                className="rounded-xl border"
                style={{
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  paddingVertical: 18,
                  paddingHorizontal: 16,
                }}
              >
                <AppText
                  className="text-sm uppercase"
                  style={{
                    fontFamily: "Manrope_600SemiBold",
                    letterSpacing: 1.2,
                    color: colors.mutedForeground,
                  }}
                >
                  Flag Bearer
                </AppText>
                <Pressable
                  onPress={() =>
                    router.push(`/candidates/${flagBearer.id}`)
                  }
                  className="mt-2.5 flex-row items-center gap-3 rounded-lg p-2"
                >
                  <Image
                    source={resolveCandidatePhoto(
                      flagBearer.photo,
                      "box",
                      flagBearer.name,
                    )}
                    style={{ width: 48, height: 48, borderRadius: 10 }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={flagBearer.id}
                    transition={0}
                  />
                  <AppText
                    className="text-base"
                    style={{
                      fontFamily: "Manrope_600SemiBold",
                      color: colors.foreground,
                    }}
                  >
                    {flagBearer.name}
                  </AppText>
                </Pressable>
              </View>
            ) : null}

            <View
              className="rounded-xl border"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
                paddingVertical: 18,
                paddingHorizontal: 16,
              }}
            >
              <AppText
                className="text-sm uppercase"
                style={{
                  fontFamily: "Manrope_600SemiBold",
                  letterSpacing: 1.2,
                  color: colors.mutedForeground,
                }}
              >
                Color
              </AppText>
              <View
                className="mt-3.5 rounded-lg border-2"
                style={{
                  width: 56,
                  height: 56,
                  borderColor: colors.border,
                  backgroundColor: party.color,
                }}
              />
            </View>
          </View>
        ) : null}

        {activeTab === "candidates" ? (
          <View style={{ gap: 16 }}>
            <AppText
              className="px-1 text-xl"
              style={{
                fontFamily: "Manrope_700Bold",
                color: colors.foreground,
              }}
            >
              Candidates ({partyCandidates.length})
            </AppText>

            {partyCandidates.length > 0 ? (
              <View style={{ gap: 12 }}>
                {partyCandidates.map((candidate) => (
                  <CandidateCard
                    key={candidate.id}
                    candidate={candidate}
                    positionCandidates={partyCandidates.filter(
                      (item) => item.position === candidate.position,
                    )}
                    onPress={() =>
                      router.push(`/candidates/${candidate.id}`)
                    }
                  />
                ))}
              </View>
            ) : (
              <AppText
                className="py-4 text-center text-base"
                style={{ color: colors.mutedForeground }}
              >
                No candidates from this party
              </AppText>
            )}
          </View>
        ) : null}

        {activeTab === "contacts" ? (
          party.contacts.length > 0 ? (
            <View
              className="overflow-hidden rounded-xl border"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              {party.contacts.map((contact, index) => {
                const iconColor =
                  contact.icon === "whatsapp" ? "#25D366" : accent;
                const iconBg =
                  contact.icon === "whatsapp"
                    ? withAlpha("#25D366", 0.12)
                    : colors.muted;

                return (
                  <Pressable
                    key={`${party.id}-${contact.icon}-${index}-${contact.value}`}
                    disabled={!contact.href}
                    onPress={() => {
                      if (contact.href) void Linking.openURL(contact.href);
                    }}
                    style={({ pressed }) => ({
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 14,
                      paddingVertical: 16,
                      paddingHorizontal: 16,
                      borderBottomWidth:
                        index < party.contacts.length - 1 ? 1 : 0,
                      borderBottomColor: colors.border,
                      backgroundColor: pressed
                        ? colors.muted
                        : "transparent",
                      opacity: contact.href ? 1 : 0.55,
                    })}
                  >
                    <View
                      className="items-center justify-center rounded-full"
                      style={{
                        width: 44,
                        height: 44,
                        backgroundColor: iconBg,
                      }}
                    >
                      {contact.icon === "whatsapp" ? (
                        <WhatsAppIcon size={22} />
                      ) : contact.icon === "mail" ? (
                        <Mail size={20} color={iconColor} />
                      ) : contact.icon === "phone" ? (
                        <Phone size={20} color={iconColor} />
                      ) : (
                        <Globe size={20} color={iconColor} />
                      )}
                    </View>

                    <View className="min-w-0 flex-1">
                      <AppText
                        className="text-sm"
                        style={{
                          fontFamily: "Manrope_500Medium",
                          color: colors.mutedForeground,
                        }}
                      >
                        {contact.label}
                      </AppText>
                      <AppText
                        className="mt-1 text-base"
                        numberOfLines={2}
                        style={{
                          fontFamily: "Manrope_600SemiBold",
                          color: colors.foreground,
                        }}
                      >
                        {contact.value}
                      </AppText>
                    </View>

                    {contact.href ? (
                      <ChevronRight
                        size={20}
                        color={colors.mutedForeground}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View
              className="rounded-xl border px-4 py-5"
              style={{
                backgroundColor: colors.card,
                borderColor: colors.border,
              }}
            >
              <AppText
                className="text-center text-base"
                style={{ color: colors.mutedForeground }}
              >
                No contacts available for this party.
              </AppText>
            </View>
          )
        ) : null}
      </ScrollView>
    </View>
  );
}
