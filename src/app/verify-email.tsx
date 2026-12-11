import { supabase } from "@/../utils/supabase";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { QuickSettings } from "@/components/quick-settings";

import type { Palette } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/i18n";

/** Must match "Email OTP length" in the Supabase dashboard (Auth → Providers → Email). */
const CODE_LENGTH = 6;
/** Supabase refuses a new code for about a minute after the last one. */
const RESEND_SECONDS = 60;

/**
 * "Enter the code from your email": shown after signing up, or after trying to
 * sign in with an unconfirmed email. A correct code signs the user in, and the
 * root layout switches to the app on its own.
 */
export default function VerifyEmailScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const styles = createStyles(theme);
  const { email = "" } = useLocalSearchParams<{ email?: string }>();

  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // A code was just sent (sign-up or sign-in attempt): wait before the next one
  const [resendAt, setResendAt] = useState(
    () => Date.now() + RESEND_SECONDS * 1000,
  );
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000));

  // Tick once a second while the countdown runs
  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  async function verify(token: string) {
    if (token.length !== CODE_LENGTH || verifying) return;
    setVerifying(true);
    setError(null);
    setInfo(null);
    const { error } = await supabase.auth.verifyOtp({
      email,
      token,
      type: "email",
    });
    if (error) {
      setError(
        error.code === "otp_expired" ? t("auth.codeInvalid") : error.message,
      );
      setCode("");
      setVerifying(false);
    }
    // Success: there is a session now and the root layout opens the app
  }

  function changeCode(text: string) {
    const digits = text.replace(/\D/g, "").slice(0, CODE_LENGTH);
    setCode(digits);
    setError(null);
    // Pasted or auto-filled the full code: check it right away
    if (digits.length === CODE_LENGTH) verify(digits);
  }

  async function resend() {
    if (secondsLeft > 0 || resending) return;
    setResending(true);
    setError(null);
    setInfo(null);
    const { error } = await supabase.auth.resend({ type: "signup", email });
    if (error) {
      setError(
        error.code === "over_email_send_rate_limit"
          ? t("auth.codeRateLimit")
          : error.message,
      );
    } else {
      setInfo(t("auth.codeResent"));
    }
    // Wait again either way: Supabase would refuse an immediate retry
    setNow(Date.now());
    setResendAt(Date.now() + RESEND_SECONDS * 1000);
    setResending(false);
  }

  function backToSignIn() {
    if (router.canGoBack()) router.back();
    else router.replace("/sign-in");
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* No settings sidebar while logged out: language + theme live here */}
      <QuickSettings />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Text style={styles.title} accessibilityRole="header">
          {t("auth.codeTitle")}
        </Text>
        <Text style={styles.subtitle}>
          {t("auth.codeSentTo", { count: CODE_LENGTH, email })}
        </Text>

        <View style={styles.form}>
          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={changeCode}
            placeholder={"•".repeat(CODE_LENGTH)}
            placeholderTextColor={theme.textSecondary}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            maxLength={CODE_LENGTH}
            autoFocus
            editable={!verifying}
            accessibilityLabel={t("auth.codeLabel")}
            onSubmitEditing={() => verify(code)}
          />

          {error && <Text style={styles.error}>{error}</Text>}
          {info && <Text style={styles.info}>{info}</Text>}

          <Pressable
            style={({ pressed }) => [
              styles.button,
              (pressed || verifying || code.length < CODE_LENGTH) &&
                styles.buttonDimmed,
            ]}
            onPress={() => verify(code)}
            disabled={verifying || code.length < CODE_LENGTH}
            accessibilityRole="button"
          >
            {verifying ? (
              <ActivityIndicator color={theme.onAccent} />
            ) : (
              <Text style={styles.buttonText}>{t("auth.codeConfirm")}</Text>
            )}
          </Pressable>

          <Pressable
            onPress={resend}
            disabled={secondsLeft > 0 || resending}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.link,
                secondsLeft === 0 && !resending && styles.linkActive,
              ]}
            >
              {secondsLeft > 0
                ? t("auth.codeResendIn", { seconds: secondsLeft })
                : t("auth.codeResend")}
            </Text>
          </Pressable>

          {/* signUp with a registered email sends nothing and reports no error */}
          <Text style={styles.hint}>{t("auth.codeNoMail")}</Text>

          <Pressable onPress={backToSignIn} accessibilityRole="button">
            <Text style={styles.link}>{t("auth.switchToSignIn")}</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: theme.background },
    container: {
      flex: 1,
      justifyContent: "center",
      padding: 24,
      width: "100%",
      maxWidth: 480,
      alignSelf: "center",
    },
    title: {
      fontSize: 28,
      fontWeight: "800",
      color: theme.text,
      textAlign: "center",
    },
    subtitle: {
      fontSize: 16,
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 8,
      marginBottom: 32,
    },
    form: { gap: 12 },
    codeInput: {
      borderWidth: 1,
      borderColor: theme.backgroundSelected,
      borderRadius: 10,
      paddingVertical: 14,
      fontSize: 28,
      fontWeight: "700",
      letterSpacing: 10,
      textAlign: "center",
      color: theme.text,
    },
    error: { color: theme.dangerText, textAlign: "center" },
    info: { color: theme.success, textAlign: "center" },
    button: {
      backgroundColor: theme.accent,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 4,
    },
    buttonDimmed: { opacity: 0.6 },
    buttonText: { color: theme.onAccent, fontSize: 16, fontWeight: "600" },
    link: {
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 8,
    },
    linkActive: { color: theme.accentText, fontWeight: "600" },
    hint: {
      color: theme.textSecondary,
      fontSize: 13,
      textAlign: "center",
      marginTop: 16,
    },
  });
