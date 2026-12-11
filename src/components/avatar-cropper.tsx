import type { CropRect } from "@/../utils/avatar";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/i18n";

const MAX_ZOOM = 5;
/** How much one tap on − / + zooms */
const ZOOM_STEP = 1.4;

export type CropSource = { uri: string; width: number; height: number };

/**
 * Full-screen crop step for a new profile picture: the photo behind a round
 * window that shows exactly what the avatar will look like. Drag to move,
 * pinch (or − / +) to zoom. Works the same on iOS, Android and the web.
 */
export function AvatarCropper({
  source,
  onCancel,
  onConfirm,
}: {
  source: CropSource;
  onCancel: () => void;
  /** The chosen square in the photo's own pixels */
  onConfirm: (crop: CropRect) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();

  // Square work area and the round window inside it
  const area = Math.min(window.width, window.height - 220, 420);
  const circle = Math.round(area * 0.86);
  // At zoom 1 the photo just covers the circle
  const baseScale = circle / Math.min(source.width, source.height);

  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);

  // Keep the circle covered: the photo may only move as far as it overhangs
  const clamp = (value: number, z: number, side: number) => {
    "worklet";
    const overhang = Math.max(0, (side * baseScale * z - circle) / 2);
    return Math.min(overhang, Math.max(-overhang, value));
  };

  const pan = usePanGesture({
    onUpdate: (e) => {
      "worklet";
      const z = zoom.get();
      x.set(clamp(x.get() + e.changeX, z, source.width));
      y.set(clamp(y.get() + e.changeY, z, source.height));
    },
  });

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      "worklet";
      const z = Math.min(MAX_ZOOM, Math.max(1, zoom.get() * e.scaleChange));
      zoom.set(z);
      x.set(clamp(x.get(), z, source.width));
      y.set(clamp(y.get(), z, source.height));
    },
  });

  const gestures = useSimultaneousGestures(pan, pinch);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { scale: zoom.get() },
    ],
  }));

  function zoomBy(factor: number) {
    const z = Math.min(MAX_ZOOM, Math.max(1, zoom.get() * factor));
    zoom.set(withTiming(z, { duration: 180 }));
    x.set(withTiming(clamp(x.get(), z, source.width), { duration: 180 }));
    y.set(withTiming(clamp(y.get(), z, source.height), { duration: 180 }));
  }

  // Translate the round window back into the photo's pixels
  const [saving, setSaving] = useState(false);
  function confirm() {
    setSaving(true);
    const scale = baseScale * zoom.get();
    const side = circle / scale;
    const originX = source.width / 2 - x.get() / scale - side / 2;
    const originY = source.height / 2 - y.get() / scale - side / 2;
    onConfirm({
      originX: Math.max(0, Math.round(originX)),
      originY: Math.max(0, Math.round(originY)),
      width: Math.round(Math.min(side, source.width)),
      height: Math.round(Math.min(side, source.height)),
    });
  }

  // Darken everything outside the circle (even-odd: the circle is a hole)
  const r = circle / 2;
  const c = area / 2;
  const scrimPath =
    `M0 0H${area}V${area}H0Z ` +
    `M${c - r} ${c}a${r} ${r} 0 1 0 ${circle} 0a${r} ${r} 0 1 0 ${-circle} 0Z`;

  const displayWidth = source.width * baseScale;
  const displayHeight = source.height * baseScale;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <GestureHandlerRootView
        style={[styles.screen, { backgroundColor: theme.background }]}
      >
        <View style={[styles.top, { paddingTop: insets.top + Spacing.three }]}>
          <ThemedText type="smallBold">{t("settings.cropTitle")}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {t("settings.cropHint")}
          </ThemedText>
        </View>

        <GestureDetector gesture={gestures}>
          <View
            style={[styles.area, { width: area, height: area }]}
            accessibilityLabel={t("settings.cropHint")}
          >
            <Animated.Image
              source={{ uri: source.uri }}
              style={[
                {
                  width: displayWidth,
                  height: displayHeight,
                  left: (area - displayWidth) / 2,
                  top: (area - displayHeight) / 2,
                },
                styles.image,
                imageStyle,
              ]}
              resizeMode="cover"
            />
            <Svg
              width={area}
              height={area}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Path d={scrimPath} fill={theme.scrim} fillRule="evenodd" />
              <Circle
                cx={c}
                cy={c}
                r={r - 1}
                stroke={theme.onAccent}
                strokeWidth={2}
                fill="none"
              />
            </Svg>
          </View>
        </GestureDetector>

        <View style={styles.zoomRow}>
          <ZoomButton
            icon={{ ios: "minus", android: "remove", web: "remove" }}
            label={t("settings.zoomOut")}
            onPress={() => zoomBy(1 / ZOOM_STEP)}
          />
          <ZoomButton
            icon={{ ios: "plus", android: "add", web: "add" }}
            label={t("settings.zoomIn")}
            onPress={() => zoomBy(ZOOM_STEP)}
          />
        </View>

        <View
          style={[
            styles.buttons,
            { paddingBottom: insets.bottom + Spacing.four },
          ]}
        >
          <Pressable
            onPress={onCancel}
            disabled={saving}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}
          >
            <ThemedText type="smallBold">{t("common.cancel")}</ThemedText>
          </Pressable>
          <Pressable
            onPress={confirm}
            disabled={saving}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.accent },
              (pressed || saving) && styles.pressed,
            ]}
          >
            <ThemedText type="smallBold" style={{ color: theme.onAccent }}>
              {t("settings.cropConfirm")}
            </ThemedText>
          </Pressable>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function ZoomButton({
  icon,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof SymbolView>["name"];
  label: string;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.zoomButton,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}
    >
      <SymbolView name={icon} size={20} tintColor={theme.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "space-between",
  },
  top: {
    alignItems: "center",
    gap: Spacing.one,
    paddingHorizontal: Spacing.four,
  },
  area: {
    overflow: "hidden",
  },
  image: {
    position: "absolute",
  },
  zoomRow: {
    flexDirection: "row",
    gap: Spacing.four,
  },
  zoomButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  buttons: {
    flexDirection: "row",
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    width: "100%",
    maxWidth: 420,
  },
  button: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
});
