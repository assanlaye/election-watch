import { useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import { useAuth, useUser } from "@clerk/expo";
import { useRouter } from "expo-router";

import { AppText } from "@/components/AppText";
import { BrandColors } from "@/constants/themeColors";
import { useThemeColors } from "@/hooks/useThemeColors";

/**
 * Expo Go–friendly profile control (native UserButton needs a dev build).
 * Left header: avatar → account sheet with sign out.
 */
export function UserProfileButton() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const { colors } = useThemeColors();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const email =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses?.[0]?.emailAddress ??
    "";
  // Never fall back to email here — that duplicates the subtitle line.
  const displayName =
    user?.fullName?.trim() ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    null;
  const matNumber =
    typeof user?.unsafeMetadata?.matNumber === "string"
      ? user.unsafeMetadata.matNumber
      : typeof user?.unsafeMetadata?.matNumber === "number"
        ? String(user.unsafeMetadata.matNumber)
        : null;
  const initial = (
    user?.firstName?.[0] ||
    displayName?.[0] ||
    "?"
  ).toUpperCase();
  // Clerk's default silhouette isn't a real photo — only show custom images.
  const imageUrl =
    user?.hasImage && user.imageUrl ? user.imageUrl : undefined;

  const onSignOut = async () => {
    setOpen(false);
    await signOut();
    router.replace("/sign-in");
  };

  return (
    <>
      <Pressable
        accessibilityLabel="Account"
        onPress={() => setOpen(true)}
        className="h-10 w-10 items-center justify-center overflow-hidden rounded-full"
        style={{ backgroundColor: colors.muted }}
        hitSlop={8}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={{ width: 36, height: 36, borderRadius: 18 }}
          />
        ) : (
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_700Bold",
              fontSize: 14,
              color: BrandColors.electionNavy,
            }}
          >
            {initial}
          </AppText>
        )}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          className="flex-1 justify-end bg-black/40"
          onPress={() => setOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            className="rounded-t-3xl px-5 pb-10 pt-5"
            style={{ backgroundColor: colors.card }}
          >
            <View className="mb-4 flex-row items-center gap-3">
              <View
                className="h-12 w-12 items-center justify-center overflow-hidden rounded-full"
                style={{ backgroundColor: colors.muted }}
              >
                {imageUrl ? (
                  <Image
                    source={{ uri: imageUrl }}
                    style={{ width: 48, height: 48, borderRadius: 24 }}
                  />
                ) : (
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 18,
                      color: BrandColors.electionNavy,
                    }}
                  >
                    {initial}
                  </AppText>
                )}
              </View>
              <View className="flex-1">
                <AppText
                  numberOfLines={1}
                  style={{
                    fontFamily: "PlusJakartaSans_700Bold",
                    fontSize: 16,
                    color: colors.foreground,
                  }}
                >
                  {displayName || "Student"}
                </AppText>
                {matNumber ? (
                  <AppText
                    numberOfLines={1}
                    style={{
                      fontFamily: "PlusJakartaSans_500Medium",
                      fontSize: 13,
                      color: colors.mutedForeground,
                    }}
                  >
                    Mat {matNumber}
                  </AppText>
                ) : null}
                {email ? (
                  <AppText
                    numberOfLines={1}
                    style={{
                      fontFamily: "PlusJakartaSans_400Regular",
                      fontSize: 13,
                      color: colors.mutedForeground,
                    }}
                  >
                    {email}
                  </AppText>
                ) : null}
              </View>
            </View>

            <Pressable
              onPress={() => void onSignOut()}
              className="items-center rounded-full py-3.5"
              style={{ backgroundColor: BrandColors.electionNavy }}
            >
              <AppText
                style={{
                  fontFamily: "PlusJakartaSans_700Bold",
                  fontSize: 15,
                  color: "#ffffff",
                }}
              >
                Sign out
              </AppText>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
