import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";

import { glassSurface } from "@/components/glass-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import {
  THEME_MODES,
  type ThemeMode,
  useTheme,
  useThemeMode,
} from "@/hooks/use-theme";
import { LANGUAGES, LANGUAGE_NAMES, useI18n } from "@/i18n";

const THEME_ICONS: Record<ThemeMode, SymbolViewProps["name"]> = {
  system: {
    ios: "circle.lefthalf.filled",
    android: "contrast",
    web: "contrast",
  },
  light: { ios: "sun.max", android: "light_mode", web: "light_mode" },
  dark: { ios: "moon", android: "dark_mode", web: "dark_mode" },
};

const THEME_LABELS = {
  system: "settings.themeSystem",
  light: "settings.themeLight",
  dark: "settings.themeDark",
} as const;

/** The option after `value`, starting over at the end. */
function next<T>(options: readonly T[], value: T) {
  return options[(options.indexOf(value) + 1) % options.length];
}

/**
 * Language and light/dark switch for the logged-out screens (sign-in, code),
 * where the settings sidebar isn't available. Sits in the top-right corner.
 */
export function QuickSettings() {
  const theme = useTheme();
  const { t, language, setLanguage } = useI18n();
  const { mode, setMode } = useThemeMode();
  const nextLanguage = next(LANGUAGES, language);
  const nextMode = next(THEME_MODES, mode);

  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => setLanguage(nextLanguage)}
        accessibilityRole="button"
        accessibilityLabel={`${t("settings.language")}: ${LANGUAGE_NAMES[language]}`}
        accessibilityHint={t("settings.switchTo", {
          name: LANGUAGE_NAMES[nextLanguage],
        })}
        hitSlop={4}
        style={({ pressed }) => [
          styles.button,
          styles.language,
          glassSurface(theme),
          pressed && styles.pressed,
        ]}
      >
        <SymbolView
          name={{ ios: "globe", android: "language", web: "language" }}
          size={18}
          tintColor={theme.text}
        />
        <ThemedText type="smallBold">{language.toUpperCase()}</ThemedText>
      </Pressable>

      <Pressable
        onPress={() => setMode(nextMode)}
        accessibilityRole="button"
        accessibilityLabel={`${t("settings.theme")}: ${t(THEME_LABELS[mode])}`}
        accessibilityHint={t("settings.switchTo", {
          name: t(THEME_LABELS[nextMode]),
        })}
        hitSlop={4}
        style={({ pressed }) => [
          styles.button,
          glassSurface(theme),
          pressed && styles.pressed,
        ]}
      >
        <SymbolView name={THEME_ICONS[mode]} size={20} tintColor={theme.text} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  button: {
    height: 40,
    minWidth: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  language: {
    flexDirection: "row",
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
  },
  pressed: { opacity: 0.7 },
});
