import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/expo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";

import { AppText } from "@/components/AppText";
import { OtpDigitInput } from "@/components/OtpDigitInput";
import { SignInBentoGrid } from "@/components/SignInBentoGrid";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import {
  buildUtgEmail,
  isUtgEmail,
  normalizeEmail,
  normalizeMatNumber,
  parseStudentName,
  UTG_EMAIL_DOMAIN,
} from "@/lib/auth";
import { getOnboardingDone } from "@/lib/storage";

type Step = "details" | "code";

const SHEET_BG = "#FFFFFF";
const PAGE_BG = "#FFFFFF";
const MUTED = "#6b7285";
const INK = "#0f1729";
const FIELD_BG = "#F4F6FA";
const FIELD_BORDER = "#E2E6EE";

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isSignedIn, isLoaded } = useAuth();
  const { user: clerkUser } = useClerk();
  const { signIn, errors: signInErrors, fetchStatus: signInStatus } = useSignIn();
  const { signUp, errors: signUpErrors, fetchStatus: signUpStatus } = useSignUp();

  const [step, setStep] = useState<Step>("details");
  const [fullName, setFullName] = useState("");
  const [matNumber, setMatNumber] = useState("");
  const [email, setEmail] = useState("");
  const [emailEdited, setEmailEdited] = useState(false);
  const [derivedEmail, setDerivedEmail] = useState("");
  const [code, setCode] = useState("");
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [localError, setLocalError] = useState<string | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);

  const busy =
    signInStatus === "fetching" || signUpStatus === "fetching";

  const autoEmail = useMemo(
    () => buildUtgEmail(fullName, matNumber) ?? "",
    [fullName, matNumber],
  );

  // Autofill email from name + mat unless the user has edited it.
  useEffect(() => {
    if (!emailEdited) setEmail(autoEmail);
  }, [autoEmail, emailEdited]);

  const navigateHome = useCallback(() => {
    router.replace("/home");
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const done = await getOnboardingDone();
      if (cancelled) return;
      if (!done) {
        router.replace("/onboarding");
        return;
      }
      setOnboardingChecked(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (isLoaded && isSignedIn) navigateHome();
  }, [isLoaded, isSignedIn, navigateHome]);

  if (!onboardingChecked || !isLoaded || isSignedIn) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: PAGE_BG,
        }}
      >
        <ActivityIndicator color={BrandColors.electionNavy} />
      </View>
    );
  }

  const fieldError =
    mode === "signIn"
      ? signInErrors?.fields?.identifier?.message ||
        signInErrors?.fields?.code?.message ||
        signInErrors?.fields?.emailAddress?.message
      : signUpErrors?.fields?.emailAddress?.message ||
        signUpErrors?.fields?.code?.message ||
        signUpErrors?.fields?.firstName?.message ||
        signUpErrors?.fields?.lastName?.message;

  const sendCode = async () => {
    setLocalError(null);
    const parsed = parseStudentName(fullName);
    const mat = normalizeMatNumber(matNumber);
    const address = normalizeEmail(email);

    if (!parsed) {
      setLocalError("Enter your full name (first and last).");
      return;
    }
    if (!mat) {
      setLocalError("Enter your mat number.");
      return;
    }
    if (!address) {
      setLocalError("Enter your university email.");
      return;
    }
    if (!isUtgEmail(address)) {
      setLocalError(`Email must end with @${UTG_EMAIL_DOMAIN}.`);
      return;
    }

    setDerivedEmail(address);

    const { error } = await signIn.emailCode.sendCode({
      emailAddress: address,
    });

    if (error) {
      const codeName =
        (error as { errors?: { code?: string }[]; code?: string })?.errors?.[0]
          ?.code || (error as { code?: string }).code;
      const shouldSignUp =
        codeName === "form_identifier_not_found" ||
        /not found|couldn't find|could not find/i.test(error.message || "");

      if (shouldSignUp) {
        const { error: createErr } = await signUp.create({
          emailAddress: address,
          firstName: parsed.firstName,
          lastName: parsed.lastName,
          unsafeMetadata: { matNumber: mat },
        });
        if (createErr) {
          setLocalError(
            createErr.message || error.message || "Could not start sign-up.",
          );
          return;
        }
        const { error: sendErr } = await signUp.verifications.sendEmailCode();
        if (sendErr) {
          setLocalError(sendErr.message || "Could not send code.");
          return;
        }
        setMode("signUp");
        setStep("code");
        return;
      }
      setLocalError(error.message || "Could not send code.");
      return;
    }

    setMode("signIn");
    setStep("code");
  };

  const verifyCode = async () => {
    setLocalError(null);
    const trimmed = code.trim();
    if (!trimmed) {
      setLocalError("Enter the verification code.");
      return;
    }

    const syncProfile = async () => {
      const parsed = parseStudentName(fullName);
      const mat = normalizeMatNumber(matNumber);
      if (!parsed || !clerkUser) return;
      try {
        await clerkUser.update({
          firstName: parsed.firstName,
          lastName: parsed.lastName,
          unsafeMetadata: {
            ...(clerkUser.unsafeMetadata ?? {}),
            matNumber: mat,
          },
        });
      } catch {
        // Profile display still works next session if Dashboard name fields allow it
      }
    };

    if (mode === "signIn") {
      const { error } = await signIn.emailCode.verifyCode({ code: trimmed });
      if (error) {
        setLocalError(error.message || "Invalid code.");
        return;
      }
      if (signIn.status === "complete") {
        await signIn.finalize({
          navigate: async ({ session }) => {
            if (session?.currentTask) return;
            await syncProfile();
            navigateHome();
          },
        });
      }
      return;
    }

    const { error } = await signUp.verifications.verifyEmailCode({
      code: trimmed,
    });
    if (error) {
      setLocalError(error.message || "Invalid code.");
      return;
    }
    if (signUp.status === "complete") {
      await signUp.finalize({
        navigate: async ({ session }) => {
          if (session?.currentTask) return;
          await syncProfile();
          navigateHome();
        },
      });
    }
  };

  const resend = async () => {
    setLocalError(null);
    if (mode === "signIn") {
      await signIn.emailCode.sendCode();
      return;
    }
    await signUp.verifications.sendEmailCode();
  };

  const inputStyle = {
    backgroundColor: FIELD_BG,
    borderColor: FIELD_BORDER,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: INK,
    fontFamily: "PlusJakartaSans_400Regular" as const,
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: PAGE_BG }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {/* Light icons over the clipped photo collage (like the reference) */}
      <ExpoStatusBar style="light" />
      {Platform.OS === "android" ? (
        <StatusBar
          translucent
          backgroundColor="transparent"
          barStyle="light-content"
        />
      ) : null}
      <View style={{ flex: 1 }}>
        {/* Full-bleed bento — tiles intentionally clip at top & sides */}
        <SignInBentoGrid />

        <ScrollView
          style={{
            flex: 1,
            marginTop: -120,
            backgroundColor: "transparent",
          }}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 0,
            paddingBottom: Math.max(insets.bottom, 16) + 20,
            flexGrow: 1,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ alignItems: "center", marginBottom: 12 }}>
            <Image
              source={images.logo}
              style={{ width: 76, height: 76 }}
              resizeMode="contain"
              accessibilityLabel="Election Watch"
            />
          </View>
          <AppText
            style={{
              fontFamily: "PlusJakartaSans_800ExtraBold",
              fontSize: 28,
              color: BrandColors.electionNavy,
              letterSpacing: -0.4,
              textAlign: "center",
            }}
          >
            {step === "details" ? "Sign in to vote" : "Enter your code"}
          </AppText>
          <AppText
            style={{
              marginTop: 16,
              fontFamily: "PlusJakartaSans_400Regular",
              fontSize: 15,
              lineHeight: 22,
              color: MUTED,
              textAlign: "center",
            }}
          >
            {step === "details"
              ? "Use your full name and mat number. We’ll send a one-time code to your UTG email."
              : `We sent a code to ${derivedEmail}.`}
          </AppText>

          {step === "details" ? (
            <View style={{ marginTop: 22, gap: 12 }}>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                autoCapitalize="words"
                autoCorrect={false}
                placeholder="Full name (e.g. Alassan Saine)"
                placeholderTextColor={MUTED}
                editable={!busy}
                style={inputStyle}
              />
              <TextInput
                value={matNumber}
                onChangeText={setMatNumber}
                keyboardType="number-pad"
                placeholder="Mat number (e.g. 22226129)"
                placeholderTextColor={MUTED}
                editable={!busy}
                style={inputStyle}
              />
              <TextInput
                value={email}
                onChangeText={(value) => {
                  setEmailEdited(true);
                  setEmail(value);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                placeholder={`Email (e.g. as22226129@${UTG_EMAIL_DOMAIN})`}
                placeholderTextColor={MUTED}
                editable={!busy}
                style={inputStyle}
              />
              <Pressable
                onPress={() => void sendCode()}
                disabled={busy}
                style={{
                  marginTop: 4,
                  alignItems: "center",
                  borderRadius: 999,
                  paddingVertical: 16,
                  backgroundColor: BrandColors.electionNavy,
                  opacity: busy ? 0.7 : 1,
                }}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 16,
                      color: "#ffffff",
                    }}
                  >
                    Continue
                  </AppText>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={{ marginTop: 22, gap: 12 }}>
              <OtpDigitInput
                value={code}
                onChange={setCode}
                editable={!busy}
                autoFocus
              />
              <Pressable
                onPress={() => void verifyCode()}
                disabled={busy}
                style={{
                  alignItems: "center",
                  borderRadius: 999,
                  paddingVertical: 16,
                  backgroundColor: BrandColors.electionNavy,
                  opacity: busy ? 0.7 : 1,
                }}
              >
                {busy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <AppText
                    style={{
                      fontFamily: "PlusJakartaSans_700Bold",
                      fontSize: 16,
                      color: "#ffffff",
                    }}
                  >
                    Verify
                  </AppText>
                )}
              </Pressable>
              <Pressable onPress={() => void resend()} disabled={busy} hitSlop={8}>
                <AppText
                  style={{
                    textAlign: "center",
                    fontFamily: "PlusJakartaSans_500Medium",
                    color: BrandColors.electionNavy,
                  }}
                >
                  Resend code
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => {
                  setStep("details");
                  setCode("");
                  setLocalError(null);
                  setMode("signIn");
                }}
                hitSlop={8}
              >
                <AppText
                  style={{
                    textAlign: "center",
                    fontFamily: "PlusJakartaSans_400Regular",
                    color: MUTED,
                  }}
                >
                  Use a different name
                </AppText>
              </Pressable>
            </View>
          )}

          {(localError || fieldError) && (
            <AppText
              style={{
                marginTop: 14,
                fontFamily: "PlusJakartaSans_500Medium",
                color: "#ef4444",
                textAlign: "center",
              }}
            >
              {localError || fieldError}
            </AppText>
          )}

          <View nativeID="clerk-captcha" />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
