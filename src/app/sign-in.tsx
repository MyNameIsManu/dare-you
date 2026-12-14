import { supabase } from "@/../utils/supabase";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { QuickSettings } from "@/components/quick-settings";

import { useI18n } from "@/i18n";
import { useIsPhoneWeb } from "@/hooks/use-phone-web";
import { useTheme } from "@/hooks/use-theme";
import { DareLogo } from "@/components/dare-logo";
import type { Palette } from "@/constants/theme";

type Mode = "signIn" | "signUp";

const USERNAME_PATTERN = /^[a-z0-9_]{3,30}$/;
const USERNAME_MAX = 30;

type Field = "username" | "displayName" | "email" | "password";
/** Typing this many characters turns the bear's head from left to right */
const READ_ALONG_CHARS = 28;
/** How far the bear looks down at the form while reading along (0…1) */
const READ_ALONG_DOWN = 0.5;
/** Desktop web: the form never gets narrower than this */
const FORM_MIN_WIDTH = 320;

/**
 * Turn whatever is typed into a valid username while typing, instead of
 * rejecting it later: lower case, umlauts spelled out, spaces/hyphens/dots
 * become "_", anything else is dropped. "Jürgen Müller" → "juergen_mueller".
 */
function toUsername(text: string) {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[\s.-]/g, "_")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, USERNAME_MAX);
}

export default function SignInScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const styles = createStyles(theme);
  // Desktop web: a third of the window, centred (full width on phones)
  const window = useWindowDimensions();
  const isPhoneWeb = useIsPhoneWeb();
  const isDesktopWeb = Platform.OS === "web" && !isPhoneWeb;
  const formWidth = isDesktopWeb
    ? { width: Math.max(FORM_MIN_WIDTH, Math.round(window.width * 0.33)) }
    : null;

  const [mode, setMode] = useState<Mode>("signIn");
  const [displayName, setDisplayName] = useState("");
  // null = not edited yet: suggest one from the display name
  // ("Anna Schmidt" → "anna_schmidt"). Once typed in, the user's choice stays.
  const [ownUsername, setOwnUsername] = useState<string | null>(null);
  const username = ownUsername ?? toUsername(displayName);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Which field is active: the bear reads along (mobile) or closes its eyes
  // (password)
  const [focused, setFocused] = useState<Field | null>(null);
  const focus = (field: Field) => ({
    onFocus: () => setFocused(field),
    onBlur: () => setFocused((current) => (current === field ? null : current)),
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignUp = mode === "signUp";

  /** Open the "enter code" screen. Afterwards this screen shows sign-in. */
  function goToCode(address: string) {
    setMode("signIn");
    router.push({ pathname: "/verify-email", params: { email: address } });
  }

  async function handleSubmit() {
    setError(null);

    if (!email.trim() || !password) {
      setError(t("auth.missingCredentials"));
      return;
    }

    setLoading(true);

    if (isSignUp) {
      const cleanUsername = username.trim().toLowerCase();

      if (!displayName.trim()) {
        setError(t("auth.missingDisplayName"));
        setLoading(false);
        return;
      }
      if (!USERNAME_PATTERN.test(cleanUsername)) {
        setError(t("auth.invalidUsername"));
        setLoading(false);
        return;
      }

      const { data: available, error: checkError } = await supabase.rpc(
        "is_username_available",
        { name: cleanUsername },
      );
      if (checkError) {
        setError(checkError.message);
        setLoading(false);
        return;
      }
      if (!available) {
        setError(t("auth.usernameTaken"));
        setLoading(false);
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        // Read by the database trigger that creates the profile
        options: {
          data: { display_name: displayName.trim(), username: cleanUsername },
        },
      });
      if (error) setError(error.message);
      // No session = the email must be confirmed with the code first
      else if (!data.session) goToCode(email.trim());
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error?.code === "email_not_confirmed") {
        // Signed up but never entered the code: send a fresh one.
        // A refused resend (too soon) is fine; the code screen can retry.
        await supabase.auth.resend({ type: "signup", email: email.trim() });
        goToCode(email.trim());
      } else if (error) {
        setError(error.message);
      }
    }

    // On success there is now a session, and the root layout switches to the app automatically
    setLoading(false);
  }

  function switchMode() {
    setMode(isSignUp ? "signIn" : "signUp");
    setError(null);
  }

  // Mobile: while typing, the head follows the text from left to right and
  // looks down at the form. Password or no field: straight ahead.
  const typed =
    focused === "username"
      ? username
      : focused === "displayName"
        ? displayName
        : focused === "email"
          ? email
          : null;
  const readAlong =
    typed === null
      ? { x: 0, y: 0 }
      : {
          x:
            (Math.min(typed.length, READ_ALONG_CHARS) / READ_ALONG_CHARS) * 2 -
            1,
          y: READ_ALONG_DOWN,
        };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* No settings sidebar while logged out: language + theme live here */}
      <QuickSettings />
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero} accessible accessibilityRole="header">
            {/* Desktop web: the bear looks at the mouse. Everywhere: it
                closes its eyes while the password is typed */}
            <DareLogo
              width={170}
              followPointer={isDesktopWeb && focused !== "password"}
              eyesClosed={focused === "password"}
              look={
                isDesktopWeb && focused !== "password" ? undefined : readAlong
              }
            />
          </View>

          <View style={[styles.form, formWidth]}>
            {isSignUp && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder={t("auth.username")}
                  placeholderTextColor={theme.textSecondary}
                  value={username}
                  onChangeText={(text) => setOwnUsername(toUsername(text))}
                  {...focus("username")}
                  maxLength={USERNAME_MAX}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username-new"
                  textContentType="username"
                  accessibilityHint={t("auth.usernameHint")}
                />
                <TextInput
                  style={styles.input}
                  placeholder={t("auth.displayName")}
                  placeholderTextColor={theme.textSecondary}
                  value={displayName}
                  onChangeText={setDisplayName}
                  {...focus("displayName")}
                  autoComplete="name"
                  textContentType="name"
                />
              </>
            )}

            <TextInput
              style={styles.input}
              placeholder={t("auth.email")}
              placeholderTextColor={theme.textSecondary}
              value={email}
              onChangeText={setEmail}
              {...focus("email")}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete="email"
              textContentType="emailAddress"
            />

            <TextInput
              style={styles.input}
              placeholder={t("auth.password")}
              placeholderTextColor={theme.textSecondary}
              value={password}
              onChangeText={setPassword}
              {...focus("password")}
              secureTextEntry
              autoComplete={isSignUp ? "new-password" : "current-password"}
              textContentType={isSignUp ? "newPassword" : "password"}
            />

            {error && <Text style={styles.error}>{error}</Text>}

            <Pressable
              style={({ pressed }) => [
                styles.button,
                (pressed || loading) && styles.buttonPressed,
              ]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={theme.onAccent} />
              ) : (
                <Text style={styles.buttonText}>
                  {isSignUp ? t("auth.signUp") : t("auth.signIn")}
                </Text>
              )}
            </Pressable>

            <Pressable onPress={switchMode} disabled={loading}>
              <Text style={styles.switchText}>
                {isSignUp ? t("auth.switchToSignIn") : t("auth.switchToSignUp")}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: theme.background },
    container: { flex: 1 },
    scroll: { flexGrow: 1, justifyContent: "center", padding: 24 },
    hero: { alignItems: "center", justifyContent: "center", marginBottom: 28 },
    form: { gap: 12, alignSelf: "center", width: "100%" },
    input: {
      borderWidth: 1,
      borderColor: theme.backgroundSelected,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: theme.text,
    },
    error: { color: theme.danger },
    button: {
      backgroundColor: theme.accent,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: "center",
      marginTop: 4,
    },
    buttonPressed: { opacity: 0.7 },
    buttonText: { color: theme.onAccent, fontSize: 16, fontWeight: "600" },
    switchText: {
      color: theme.textSecondary,
      textAlign: "center",
      marginTop: 8,
    },
  });
