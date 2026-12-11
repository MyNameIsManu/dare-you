import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import { glassSurface } from "@/components/glass-card";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";

/** "Max Mustermann" → "MM", "max" → "M" */
function initials(name: string) {
  const parts = name.replace(/^@/, "").trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts.at(-1)!] : parts;
  return letters.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

/**
 * Round profile picture; falls back to initials while there is no photo.
 * `admin` draws a golden ring around it (same overall size). With `label`,
 * a golden pill (e.g. "Admin") sits on the bottom of the ring, merged with it.
 */
export function Avatar({
  name,
  url,
  size = 64,
  admin = false,
  label,
}: {
  name: string;
  url?: string | null;
  size?: number;
  admin?: boolean;
  /** Text on the ring's bottom edge; only shown for admins */
  label?: string;
}) {
  const theme = useTheme();
  // Ring and the small gap between ring and picture grow with the avatar
  const ring = admin ? Math.max(2, Math.round(size / 24)) : 0;
  const gap = admin ? Math.max(1, Math.round(ring * 0.75)) : 0;
  const inner = size - 2 * (ring + gap);
  const shape = { width: inner, height: inner, borderRadius: inner / 2 };

  const picture = url ? (
    <Image
      source={{ uri: url }}
      style={shape}
      contentFit="cover"
      accessibilityIgnoresInvertColors
    />
  ) : (
    <View
      style={[styles.fallback, shape, glassSurface(theme)]}
      accessible={false}
    >
      <ThemedText
        style={{
          fontSize: inner * 0.38,
          lineHeight: inner * 0.5,
          fontWeight: 700,
        }}
      >
        {initials(name)}
      </ThemedText>
    </View>
  );

  if (!admin) return picture;

  return (
    <View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
          borderColor: theme.admin,
        },
      ]}
    >
      {picture}
      {label && (
        // Centred on the ring's bottom edge, in the ring's colour
        <View style={styles.labelAnchor} pointerEvents="none">
          <View
            style={[
              styles.label,
              {
                backgroundColor: theme.admin,
                transform: [{ translateY: LABEL_HEIGHT / 2 + ring / 2 }],
              },
            ]}
          >
            <ThemedText
              type="smallBold"
              style={[styles.labelText, { color: theme.onAdmin }]}
            >
              {label}
            </ThemedText>
          </View>
        </View>
      )}
    </View>
  );
}

const LABEL_HEIGHT = 22;

const styles = StyleSheet.create({
  fallback: {
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    alignItems: "center",
    justifyContent: "center",
  },
  // Spans the avatar's bottom edge, so the label can centre on it
  labelAnchor: {
    position: "absolute",
    left: -50,
    right: -50,
    bottom: 0,
    alignItems: "center",
  },
  label: {
    height: LABEL_HEIGHT,
    paddingHorizontal: 10,
    borderRadius: LABEL_HEIGHT / 2,
    justifyContent: "center",
  },
  labelText: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
});
