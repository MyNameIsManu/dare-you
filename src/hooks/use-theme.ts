import "expo-sqlite/localStorage/install";
import { useSyncExternalStore } from "react";
import { Appearance } from "react-native";

import { Colors, type Palette } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

/** What the user picked in the settings; "system" follows the device. */
export type ThemeMode = "system" | "light" | "dark";
export const THEME_MODES: readonly ThemeMode[] = ["system", "light", "dark"];

const STORAGE_KEY = "themeMode";

function initialMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") {
      return saved;
    }
  } catch {
    // Storage not available: follow the device
  }
  return "system";
}

let current: ThemeMode = initialMode();
const listeners = new Set<() => void>();

/** Also tell the OS, so native pieces (keyboard, pickers, alerts) match. */
function applyToSystem(mode: ThemeMode) {
  try {
    Appearance.setColorScheme(mode === "system" ? "unspecified" : mode);
  } catch {
    // Not supported everywhere (e.g. some web setups): our own tokens still apply
  }
}
applyToSystem(current);

export function setThemeMode(mode: ThemeMode) {
  if (mode === current) return;
  current = mode;
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Not saved: the choice only lasts until the app restarts
  }
  applyToSystem(mode);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getMode = () => current;

/** The user's choice (system / light / dark) and a way to change it. */
export function useThemeMode() {
  const mode = useSyncExternalStore(subscribe, getMode, getMode);
  return { mode, setMode: setThemeMode };
}

/** "light" or "dark": the choice, or the device setting when it is "system". */
export function useColorMode(): "light" | "dark" {
  const { mode } = useThemeMode();
  const system = useColorScheme();
  if (mode === "system") return system === "dark" ? "dark" : "light";
  return mode;
}

/** All colour tokens for the current mode (see src/constants/theme.ts). */
export function useTheme(): Palette {
  return Colors[useColorMode()];
}
