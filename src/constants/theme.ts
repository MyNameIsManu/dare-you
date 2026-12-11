/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import "@/global.css";

import { Platform } from "react-native";

/**
 * THE place for colours. Change the values in BASE and everything derived
 * from them (glow, soft fills, urgency, dark text tone) follows.
 *
 * Rules:
 * - Components never contain hex values: use `useTheme()` (or
 *   `<ThemedText themeColor>` / `<ThemedView type>`).
 * - `StyleSheet.create` can't call hooks, so a token that changes with the
 *   theme goes inline (`style={[styles.x, { color: theme.y }]}`), or the
 *   styles are built from the theme: `createStyles(theme)`.
 * - Light and dark have the same keys. Fills that carry white text (buttons)
 *   use `accent`; rings, progress and text in the accent tone use the
 *   `urgency*` / `accentText` tokens, which are lighter in dark mode.
 */
/** The DARE logo (see DareLogo): ink = letters and the A, tick = the check mark */
const LOGO = {
  ink: "#0F1A14",
  tick: "#00B25F",
  darkInk: "#F2FBF5",
  darkTick: "#2EE58A",
} as const;

const BASE = {
  /** The one brand colour: primary actions, rings, progress, links */
  accent: "#466995",
  ink: "#1A1A1F",
  mute: "#5A5A63",
  ground: "#F4F6F9",
  danger: "#C62828",
  success: "#2E7D32",
} as const;

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** "#RRGGBB" + alpha (0–1) → "rgba(r,g,b,a)" */
export function withAlpha(hex: string, alpha: number) {
  const [r, g, b] = channels(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Mix a colour with black: amount 0 = unchanged, 1 = black. */
function darken(hex: string, amount: number) {
  const [r, g, b] = channels(hex).map((c) => Math.round(c * (1 - amount)));
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const light = {
  // Base
  text: BASE.ink,
  textSecondary: BASE.mute,
  background: BASE.ground,
  backgroundElement: withAlpha(BASE.ink, 0.05),
  backgroundSelected: withAlpha(BASE.ink, 0.1),

  // Accent (derived from BASE.accent)
  accent: BASE.accent,
  /** Darker tone for text on light/glass surfaces (contrast) */
  accentText: darken(BASE.accent, 0.18),
  /** Text and icons on top of an accent fill */
  onAccent: "#FFFFFF",
  accentSoft: withAlpha(BASE.accent, 0.12),
  accentGlow: withAlpha(BASE.accent, 0.25),

  // Glass surfaces
  glass: "rgba(255,255,255,0.58)",
  glassBorder: "rgba(255,255,255,0.8)",
  glassHighlight: "rgba(255,255,255,0.95)",
  glassShadow: "rgba(30,45,70,0.09)",
  /** Soft colour spots behind the glass (see GlassScreen) */
  orb: withAlpha(BASE.accent, 0.3),
  orbFade: withAlpha(BASE.accent, 0),

  /** Raised surface, e.g. the selected segment of a switch */
  raised: "#FFFFFF",
  /** Dims what's outside a focus area, e.g. around the avatar crop circle */
  scrim: "rgba(0,0,0,0.55)",

  // Logo
  logoInk: LOGO.ink,
  logoTick: LOGO.tick,

  /** Admin accounts: ring around the avatar and the "Admin" label */
  admin: "#E0A82E",
  /** Text on the admin gold */
  onAdmin: BASE.ink,

  // Feedback
  /** Fill (badges) */
  danger: BASE.danger,
  /** Text and icons in the danger tone */
  dangerText: BASE.danger,
  success: BASE.success,

  // Deadline urgency (see utils/dare-progress.ts)
  urgencyCalm: BASE.ink,
  urgencySoon: BASE.accent,
  urgencyUrgent: darken(BASE.accent, 0.18),
};

export type ThemeColor = keyof typeof light;
/** Every theme has the same keys. */
export type Palette = Record<ThemeColor, string>;

const DARK = {
  ink: "#F2F4F8",
  mute: "#A8AFBC",
  ground: "#0E1219",
  /** Fill behind white text; a touch brighter than BASE.accent */
  accent: "#4F74A2",
  /** Accent tone for text, rings and progress on dark surfaces */
  accentBright: "#7BA0D0",
} as const;

const dark: Palette = {
  text: DARK.ink,
  textSecondary: DARK.mute,
  background: DARK.ground,
  backgroundElement: withAlpha("#FFFFFF", 0.07),
  backgroundSelected: withAlpha("#FFFFFF", 0.12),

  accent: DARK.accent,
  accentText: "#8FB1DB",
  onAccent: "#FFFFFF",
  accentSoft: withAlpha(DARK.accentBright, 0.2),
  accentGlow: withAlpha(DARK.accent, 0.45),

  glass: "rgba(255,255,255,0.07)",
  glassBorder: "rgba(255,255,255,0.14)",
  glassHighlight: "rgba(255,255,255,0.16)",
  glassShadow: "rgba(0,0,0,0.38)",
  orb: withAlpha("#4A74AA", 0.38),
  orbFade: withAlpha("#4A74AA", 0),

  raised: "#2B3446",
  scrim: "rgba(0,0,0,0.6)",

  logoInk: LOGO.darkInk,
  logoTick: LOGO.darkTick,

  admin: "#F2C14E",
  onAdmin: "#1A1A1F",

  danger: BASE.danger,
  dangerText: "#FF8A8A",
  success: "#66BB6A",

  urgencyCalm: DARK.ink,
  urgencySoon: DARK.accentBright,
  urgencyUrgent: "#9DBBE0",
};

export const Colors: { light: Palette; dark: Palette } = { light, dark };

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
