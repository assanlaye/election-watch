import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { useAuth, useUser } from "@clerk/expo";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Pencil } from "lucide-react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/AppText";
import { PillArrowButton } from "@/components/PillArrowButton";
import { images } from "@/constants/images";
import { useThemeColors } from "@/hooks/useThemeColors";
import {
  backfillHomeUnitToClerk,
  homeUnitFromClerkMetadata,
} from "@/lib/homeUnit";
import { useBallotStore } from "@/store/ballotStore";

const SIGN_OUT_RED = "#DC2626";
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * Expo Go–friendly profile control (native UserButton needs a dev build).
 * Left header: avatar → account sheet; tap photo/pen to update via Clerk.
 */
export function UserProfileButton() {
  const { user } = useUser();
  const { signOut } = useAuth();
  const { colors, isDark } = useThemeColors();
  const accent = colors.primary;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const clearCastForTesting = useBallotStore((s) => s.clearCastForTesting);
  const hasCast = useBallotStore((s) => s.cast);
  const homeUnitCode = useBallotStore((s) => s.homeUnitCode);
  const hydrate = useBallotStore((s) => s.hydrate);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const clerkHome = homeUnitFromClerkMetadata(
      user?.unsafeMetadata as Record<string, unknown> | undefined,
    );
    void hydrate(clerkHome).then(() => {
      if (user) void backfillHomeUnitToClerk(user);
    });
  }, [hydrate, user]);
  const [uploading, setUploading] = useState(false);
  const backdrop = useSharedValue(0);
  const sheet = useSharedValue(0);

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
  const homeAssociation =
    homeUnitCode ||
    (typeof user?.unsafeMetadata?.homeUnit === "string"
      ? user.unsafeMetadata.homeUnit.trim().toUpperCase()
      : null);
  const initial = (
    user?.firstName?.[0] ||
    displayName?.[0] ||
    "?"
  ).toUpperCase();
  // Clerk's default silhouette isn't a real photo — only show custom images.
  const imageUrl =
    user?.hasImage && user.imageUrl ? user.imageUrl : undefined;

  const finishClose = useCallback(() => {
    setOpen(false);
  }, []);

  const openSheet = useCallback(() => {
    setOpen(true);
    backdrop.value = 0;
    sheet.value = 0;
    backdrop.value = withTiming(1, {
      duration: 220,
      easing: Easing.out(Easing.cubic),
    });
    sheet.value = withTiming(1, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [backdrop, sheet]);

  const closeSheet = useCallback(
    (after?: () => void) => {
      backdrop.value = withTiming(0, {
        duration: 180,
        easing: Easing.in(Easing.cubic),
      });
      sheet.value = withTiming(
        0,
        { duration: 200, easing: Easing.in(Easing.cubic) },
        (finished) => {
          if (!finished) return;
          runOnJS(finishClose)();
          if (after) runOnJS(after)();
        },
      );
    },
    [backdrop, finishClose, sheet],
  );

  const onSignOut = () => {
    closeSheet(() => {
      void (async () => {
        await signOut();
        router.replace("/sign-in");
      })();
    });
  };

  const onResetVote = () => {
    closeSheet(() => {
      void (async () => {
        await clearCastForTesting();
        Alert.alert("Vote reset", "You can cast a new ballot on this device.");
      })();
    });
  };

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdrop.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - sheet.value) * 420 }],
  }));

  const onChangePhoto = async () => {
    if (!user || uploading) return;

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photos permission",
        "Allow photo access to update your profile picture.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
      base64: true,
    });

    if (result.canceled || !result.assets[0]?.base64) return;

    const asset = result.assets[0];
    const mimeType = asset.mimeType || "image/jpeg";
    const dataUrl = `data:${mimeType};base64,${asset.base64}`;

    setUploading(true);
    try {
      await user.setProfileImage({ file: dataUrl as unknown as Blob });
      await user.reload();
    } catch (err) {
      const message =
        err &&
        typeof err === "object" &&
        "errors" in err &&
        Array.isArray((err as { errors?: { message?: string }[] }).errors) &&
        (err as { errors: { message?: string }[] }).errors[0]?.message
          ? (err as { errors: { message?: string }[] }).errors[0].message!
          : "Could not update your profile picture. Try another photo.";
      Alert.alert("Upload failed", message);
    } finally {
      setUploading(false);
    }
  };

  const metaRows = [
    matNumber
      ? {
          key: "mat" as const,
          label: "Matriculation",
          value: matNumber,
        }
      : null,
    homeAssociation
      ? {
          key: "home" as const,
          label: "Home association",
          value: homeAssociation,
        }
      : null,
    email
      ? {
          key: "email" as const,
          label: "Email",
          value: email,
        }
      : null,
  ].filter(Boolean) as {
    key: "mat" | "home" | "email";
    label: string;
    value: string;
  }[];

  return (
    <>
      <Pressable
        accessibilityLabel="Account"
        onPress={openSheet}
        style={{
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          backgroundColor: colors.muted,
        }}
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
              color: accent,
            }}
          >
            {initial}
          </AppText>
        )}
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={() => closeSheet()}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <AnimatedPressable
            onPress={() => closeSheet()}
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: "rgba(0,0,0,0.45)" },
              backdropStyle,
            ]}
          />
          <Animated.View style={sheetStyle}>
            <View
              style={{
                backgroundColor: colors.card,
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 16) + 12,
                gap: 20,
              }}
            >
            <View
              style={{
                alignSelf: "center",
                width: 40,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.muted,
                marginBottom: 4,
              }}
            />

            <View style={{ alignItems: "center", gap: 12 }}>
              <Pressable
                onPress={() => void onChangePhoto()}
                disabled={uploading}
                accessibilityLabel="Change profile picture"
                style={{ width: 80, height: 80 }}
              >
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 40,
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    backgroundColor: isDark
                      ? "rgba(59,143,232,0.18)"
                      : "rgba(22,43,90,0.08)",
                    borderWidth: 3,
                    borderColor: isDark
                      ? "rgba(255,255,255,0.08)"
                      : "#ffffff",
                  }}
                >
                  {uploading ? (
                    <ActivityIndicator color={accent} />
                  ) : imageUrl ? (
                    <Image
                      source={{ uri: imageUrl }}
                      style={{ width: 80, height: 80, borderRadius: 40 }}
                    />
                  ) : (
                    <AppText
                      style={{
                        fontFamily: "PlusJakartaSans_800ExtraBold",
                        fontSize: 32,
                        color: accent,
                      }}
                    >
                      {initial}
                    </AppText>
                  )}
                </View>
                <View
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    right: 0,
                    bottom: 0,
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: accent,
                    borderWidth: 2,
                    borderColor: colors.card,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Pencil size={13} color="#ffffff" strokeWidth={2.5} />
                </View>
              </Pressable>

              <View style={{ alignItems: "center", gap: 4 }}>
                <AppText
                  numberOfLines={1}
                  style={{
                    fontFamily: "PlusJakartaSans_800ExtraBold",
                    fontSize: 22,
                    letterSpacing: -0.3,
                    color: colors.foreground,
                  }}
                >
                  {displayName || "Student"}
                </AppText>
                <AppText
                  style={{
                    fontFamily: "PlusJakartaSans_500Medium",
                    fontSize: 13,
                    color: colors.mutedForeground,
                  }}
                >
                  Tap photo to update
                </AppText>
              </View>
            </View>

            {metaRows.length > 0 ? (
              <View
                style={{
                  borderRadius: 18,
                  backgroundColor: isDark ? colors.elevated : "#ffffff",
                  overflow: "hidden",
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                }}
              >
                {metaRows.map((row, index) => {
                  return (
                    <View key={row.key}>
                      {index > 0 ? (
                        <View
                          style={{
                            height: StyleSheet.hairlineWidth,
                            backgroundColor: colors.border,
                            marginLeft: 36,
                          }}
                        />
                      ) : null}
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          paddingVertical: 14,
                          paddingHorizontal: 14,
                        }}
                      >
                        <Image
                          source={
                            row.key === "mat"
                              ? images.idCardIcon
                              : images.emailIcon
                          }
                          style={{
                            width: 22,
                            height: 22,
                            tintColor: accent,
                          }}
                          resizeMode="contain"
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <AppText
                            style={{
                              fontFamily: "PlusJakartaSans_500Medium",
                              fontSize: 11,
                              letterSpacing: 0.4,
                              color: colors.mutedForeground,
                              textTransform: "uppercase",
                            }}
                          >
                            {row.label}
                          </AppText>
                          <AppText
                            numberOfLines={1}
                            style={{
                              fontFamily: "PlusJakartaSans_600SemiBold",
                              fontSize: 14,
                              color: colors.foreground,
                            }}
                          >
                            {row.value}
                          </AppText>
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}

            {__DEV__ ? (
              <Pressable
                onPress={onResetVote}
                hitSlop={8}
                accessibilityLabel="Reset vote for testing"
              >
                <AppText
                  style={{
                    textAlign: "center",
                    fontFamily: "PlusJakartaSans_600SemiBold",
                    fontSize: 14,
                    color: hasCast ? accent : colors.mutedForeground,
                    paddingVertical: 4,
                  }}
                >
                  Reset vote (testing)
                </AppText>
              </Pressable>
            ) : null}

            <PillArrowButton
              label="Sign out"
              backgroundColor={SIGN_OUT_RED}
              labelColor="#ffffff"
              onPress={onSignOut}
              centerLabel
            />
            </View>
          </Animated.View>
        </View>
      </Modal>
    </>
  );
}
