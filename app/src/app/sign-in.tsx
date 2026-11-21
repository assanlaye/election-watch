import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  useWindowDimensions,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useAuth, useClerk, useSignIn, useSignUp } from "@clerk/expo";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";

import { AppText } from "@/components/AppText";
import { FloatingLabelInput } from "@/components/FloatingLabelInput";
import { OtpDigitInput } from "@/components/OtpDigitInput";
import { PillArrowButton } from "@/components/PillArrowButton";
import {
  signInBentoVisibleHeight,
  SignInBentoGrid,
} from "@/components/SignInBentoGrid";
import { images } from "@/constants/images";
import { BrandColors } from "@/constants/themeColors";
import {
  buildUtgEmail,
  CLERK_TEST_OTP,
  clampMatNumberInput,
  isClerkDevEmailLimitError,
  isClerkTestInstance,
  isUtgEmail,
  isValidMatNumber,
  MAT_NUMBER_LENGTH,
  normalizeMatNumber,
  parseStudentName,
  toClerkTestEmail,
  toProductionEmail,
  UTG_EMAIL_DOMAIN,
} from "@/lib/auth";
import { recordAppSignup } from "@/lib/api";
import {
  backfillHomeUnitToClerk,
  homeUnitFromClerkMetadata,
  resolveAndCacheHomeUnit,
  saveHomeUnit,
} from "@/lib/homeUnit";
import { getHomeUnit, getOnboardingDone } from "@/lib/storage";

type Step = "details" | "code";

const PAGE_BG = "#FFFFFF";
const MUTED = "#6b7285";
const OTP_LENGTH = 6;

export default function SignInScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { isSignedIn, isLoaded, getToken } = useAuth();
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
  const [usingTestInbox, setUsingTestInbox] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const lastAutoVerified = useRef("");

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

  /** After OTP → Home (association chosen once; restored from Clerk if needed). */
  const navigateAfterAuth = useCallback(() => {
    void (async () => {
      const clerkHome = homeUnitFromClerkMetadata(
        clerkUser?.unsafeMetadata as Record<string, unknown> | undefined,
      );
      const home = await resolveAndCacheHomeUnit({ clerkHome });
      if (!home) {
        router.replace({ pathname: "/vote", params: { purpose: "setup" } });
        return;
      }
      if (clerkUser) void backfillHomeUnitToClerk(clerkUser);
      router.replace("/home");
    })();
  }, [clerkUser, router]);

  const verifyCode = useCallback(async () => {
    setLocalError(null);
    const trimmed = code.trim();
    if (!trimmed) {
      setLocalError("Enter the verification code.");
      return;
    }

    const syncProfile = async () => {
      const parsed = parseStudentName(fullName);
      const mat = normalizeMatNumber(matNumber);
      if (!parsed || !clerkUser || !isValidMatNumber(mat)) return;
      const localHome = await getHomeUnit();
      try {
        await clerkUser.update({
          firstName: parsed.firstName,
          lastName: parsed.lastName,
          unsafeMetadata: {
            ...(clerkUser.unsafeMetadata ?? {}),
            matNumber: mat,
            ...(localHome ? { homeUnit: localHome.trim().toUpperCase() } : {}),
          },
        });
      } catch {
        // Profile display still works next session if Dashboard name fields allow it
      }
      if (localHome) {
        await saveHomeUnit(localHome, clerkUser);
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
            navigateAfterAuth();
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
          try {
            const home = await getHomeUnit();
            let token: string | null = null;
            for (let i = 0; i < 6 && !token; i++) {
              token = await getToken();
              if (!token) await new Promise((r) => setTimeout(r, 250));
            }
            if (token && home) {
              await recordAppSignup({ accessToken: token, homeUnit: home });
            }
          } catch {
            // Don't block entering the app if the count request fails.
          }
          navigateAfterAuth();
        },
      });
    }
  }, [
    clerkUser,
    code,
    fullName,
    getToken,
    matNumber,
    mode,
    navigateAfterAuth,
    signIn,
    signUp,
  ]);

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
    if (isLoaded && isSignedIn) navigateAfterAuth();
  }, [isLoaded, isSignedIn, navigateAfterAuth]);

  // Auto-verify once all OTP digits are entered.
  useEffect(() => {
    if (code.length < OTP_LENGTH) {
      lastAutoVerified.current = "";
      return;
    }
    if (step !== "code" || busy || lastAutoVerified.current === code) return;
    lastAutoVerified.current = code;
    void verifyCode();
  }, [busy, code, step, verifyCode]);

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

  const openCodeStep = (nextMode: "signIn" | "signUp", testInbox: boolean) => {
    setMode(nextMode);
    setUsingTestInbox(testInbox);
    setStep("code");
    if (testInbox) {
      lastAutoVerified.current = "";
      setCode(CLERK_TEST_OTP);
      return;
    }
    setCode("");
    lastAutoVerified.current = "";
  };

  const attemptWithAddress = async (
    address: string,
    parsed: { firstName: string; lastName: string },
    mat: string,
  ) => {
    const { error } = await signIn.emailCode.sendCode({
      emailAddress: address,
    });

    if (!error) return { ok: true as const, mode: "signIn" as const };

    const codeName =
      (error as { errors?: { code?: string }[]; code?: string })?.errors?.[0]
        ?.code || (error as { code?: string }).code;
    const shouldSignUp =
      codeName === "form_identifier_not_found" ||
      /not found|couldn't find|could not find/i.test(error.message || "");

    if (!shouldSignUp) {
      return { ok: false as const, error };
    }

    const { error: createErr } = await signUp.create({
      emailAddress: address,
      firstName: parsed.firstName,
      lastName: parsed.lastName,
      unsafeMetadata: { matNumber: mat },
    });
    if (createErr) {
      return { ok: false as const, error: createErr };
    }

    const { error: sendErr } = await signUp.verifications.sendEmailCode();
    if (sendErr) {
      return { ok: false as const, error: sendErr };
    }
    return { ok: true as const, mode: "signUp" as const };
  };

  const sendCode = async () => {
    setLocalError(null);
    const parsed = parseStudentName(fullName);
    const mat = normalizeMatNumber(matNumber);
    const baseAddress = toProductionEmail(email);
    // Dev (pk_test_): use Clerk test inbox — no real email; OTP is always 424242.
    const address = isClerkTestInstance()
      ? toClerkTestEmail(baseAddress)
      : baseAddress;

    if (!parsed) {
      setLocalError("Enter your full name (first and last).");
      return;
    }
    if (!isValidMatNumber(mat)) {
      setLocalError(`Mat number must be ${MAT_NUMBER_LENGTH} digits.`);
      return;
    }
    if (!baseAddress) {
      setLocalError("Enter your university email.");
      return;
    }
    if (!isUtgEmail(baseAddress)) {
      setLocalError(`Email must end with @${UTG_EMAIL_DOMAIN}.`);
      return;
    }

    setDerivedEmail(address);
    setEmail(baseAddress);
    setUsingTestInbox(false);

    const first = await attemptWithAddress(address, parsed, mat);
    if (first.ok) {
      openCodeStep(first.mode, isClerkTestInstance());
      return;
    }

    // Extra fallback if a non-test send hit the monthly cap.
    if (isClerkTestInstance() && isClerkDevEmailLimitError(first.error)) {
      await signUp.reset();
      const testAddress = toClerkTestEmail(baseAddress);
      setDerivedEmail(testAddress);
      const second = await attemptWithAddress(testAddress, parsed, mat);
      if (second.ok) {
        openCodeStep(second.mode, true);
        return;
      }
      setLocalError(
        second.error.message ||
          "Could not continue with a Clerk test email. Use code 424242.",
      );
      return;
    }

    setLocalError(first.error.message || "Could not send code.");
  };

  const resend = async () => {
    setLocalError(null);
    const result =
      mode === "signIn"
        ? await signIn.emailCode.sendCode()
        : await signUp.verifications.sendEmailCode();
    if (!result.error) return;

    if (
      !usingTestInbox &&
      isClerkTestInstance() &&
      isClerkDevEmailLimitError(result.error)
    ) {
      const parsed = parseStudentName(fullName);
      const mat = normalizeMatNumber(matNumber);
      const address = toProductionEmail(email);
      if (parsed && isValidMatNumber(mat) && address) {
        await signUp.reset();
        const testAddress = toClerkTestEmail(address);
        setDerivedEmail(testAddress);
        const second = await attemptWithAddress(testAddress, parsed, mat);
        if (second.ok) {
          openCodeStep(second.mode, true);
          return;
        }
        setLocalError(second.error.message || "Could not resend code.");
        return;
      }
    }

    setLocalError(result.error.message || "Could not resend code.");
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
        {/* Decorative collage — out of flow so the form can center on the page */}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 0,
          }}
        >
          <SignInBentoGrid />
        </View>

        <ScrollView
          style={{ flex: 1, zIndex: 1, backgroundColor: "transparent" }}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "flex-start",
            paddingHorizontal: 24,
            // Sit logo in the frost band under the collage (not mid-screen).
            paddingTop: Math.round(signInBentoVisibleHeight(winH) * 0.62),
            paddingBottom: Math.max(insets.bottom, 16) + 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View>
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
                : usingTestInbox
                  ? "Development test mode: no email was sent. Your code is 424242."
                  : `We sent a code to ${derivedEmail}.`}
            </AppText>

            {step === "details" ? (
              <View style={{ marginTop: 22, gap: 14 }}>
                <FloatingLabelInput
                  label="Full name"
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                  autoCorrect={false}
                  editable={!busy}
                />
                <FloatingLabelInput
                  label="Mat number"
                  value={matNumber}
                  onChangeText={(value) =>
                    setMatNumber(clampMatNumberInput(value))
                  }
                  keyboardType="number-pad"
                  maxLength={MAT_NUMBER_LENGTH}
                  editable={!busy}
                />
                <FloatingLabelInput
                  label="Email"
                  value={email}
                  onChangeText={(value) => {
                    setEmailEdited(true);
                    setEmail(value);
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  editable={!busy}
                />
                {busy ? (
                  <View
                    style={{
                      marginTop: 4,
                      height: 52,
                      borderRadius: 999,
                      backgroundColor: BrandColors.electionNavy,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: 0.7,
                    }}
                  >
                    <ActivityIndicator color="#fff" />
                  </View>
                ) : (
                  <PillArrowButton
                    label="Continue"
                    backgroundColor={BrandColors.electionNavy}
                    labelColor="#ffffff"
                    onPress={() => void sendCode()}
                    centerLabel
                    style={{ marginTop: 4 }}
                  />
                )}
              </View>
            ) : (
              <View style={{ marginTop: 22, gap: 12 }}>
                <OtpDigitInput
                  value={code}
                  onChange={setCode}
                  length={OTP_LENGTH}
                  editable={!busy}
                  autoFocus
                />
                {busy ? (
                  <View
                    style={{
                      height: 52,
                      borderRadius: 999,
                      backgroundColor: BrandColors.electionNavy,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: 0.7,
                    }}
                  >
                    <ActivityIndicator color="#fff" />
                  </View>
                ) : (
                  <PillArrowButton
                    label="Verify"
                    backgroundColor={BrandColors.electionNavy}
                    labelColor="#ffffff"
                    onPress={() => void verifyCode()}
                    centerLabel
                  />
                )}
                <Pressable
                  onPress={() => void resend()}
                  disabled={busy}
                  hitSlop={8}
                >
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
                    setUsingTestInbox(false);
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
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
