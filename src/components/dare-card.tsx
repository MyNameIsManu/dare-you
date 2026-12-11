import {
  UrgencyColors,
  dareProgress,
  progressLabel,
} from "@/../utils/dare-progress";
import {
  commentCount,
  personName,
  type Dare,
  type DarePerson,
} from "@/../utils/dares";
import { SymbolView } from "expo-symbols";
import { type ReactNode, useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Avatar } from "@/components/avatar";
import { ThemedText } from "@/components/themed-text";
import { TimeProgressBar } from "@/components/time-progress-bar";
import { Spacing } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import { useTheme } from "@/hooks/use-theme";
import { getLocale, useI18n } from "@/i18n";
import { glassSurface } from "@/components/glass-card";

function formatDeadline(iso: string) {
  return new Date(iso).toLocaleDateString(getLocale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** One dare in a list. `highlight` makes it glow briefly (e.g. right after creating it). */
export function DareCard({
  dare,
  highlight = false,
  subtitle,
  person,
  actions,
  onPress,
}: {
  dare: Dare;
  highlight?: boolean;
  /** Extra line above the title, e.g. "An Max" */
  subtitle?: string;
  /** Shown as a small avatar next to the subtitle */
  person?: DarePerson | null;
  /** Buttons shown at the bottom of the card */
  actions?: ReactNode;
  /** Makes the card tappable, e.g. to open the detail screen */
  onPress?: () => void;
}) {
  const theme = useTheme();
  const { t } = useI18n(); // re-renders on language change; use this t (the compiler caches the global one)
  const now = useNow();
  const comments = commentCount(dare);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (!highlight) return;
    // Fade in quickly, hold, then fade out slowly
    glow.value = withSequence(
      withTiming(1, { duration: 250 }),
      withDelay(1200, withTiming(0, { duration: 900 })),
    );
  }, [highlight, glow]);

  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value }));
  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + glow.value * 0.02 }],
  }));

  const isOverdue =
    dare.status === "open" && new Date(dare.deadline).getTime() < now;
  // Only a running dare that's still on time gets the bar
  const progress =
    dare.status === "open" && !isOverdue ? dareProgress(dare, now) : null;

  return (
    <Animated.View style={[styles.card, glassSurface(theme), cardStyle]}>
      {/* Highlight layer: an accent outline + tint that fades out */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glow,
          { borderColor: theme.accent, backgroundColor: theme.accentSoft },
          glowStyle,
        ]}
      />

      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityRole={onPress ? "button" : undefined}
        accessibilityHint={onPress ? t("dares.openHint") : undefined}
        style={({ pressed }) => [styles.content, pressed && styles.pressed]}
      >
        {subtitle && (
          <View style={styles.subtitle}>
            {person && (
              <Avatar
                name={personName(person)}
                url={person.avatar_url}
                size={22}
              />
            )}
            <ThemedText
              type="small"
              themeColor="textSecondary"
              numberOfLines={1}
              style={styles.subtitleText}
            >
              {subtitle}
            </ThemedText>
          </View>
        )}
        <View style={styles.titleRow}>
          <ThemedText style={[styles.title, styles.titleText]}>
            {dare.title}
          </ThemedText>
          {/* Comments (incl. replies) at a glance */}
          {comments > 0 && (
            <View
              style={styles.comments}
              accessible
              accessibilityLabel={t("dares.commentCount", { count: comments })}
            >
              <SymbolView
                name={{
                  ios: "bubble.left",
                  android: "chat_bubble_outline",
                  web: "chat_bubble_outline",
                }}
                size={16}
                tintColor={theme.textSecondary}
              />
              <ThemedText type="smallBold" themeColor="textSecondary">
                {comments}
              </ThemedText>
            </View>
          )}
        </View>
        {dare.description && (
          <ThemedText type="small" themeColor="textSecondary" numberOfLines={2}>
            {dare.description}
          </ThemedText>
        )}
        {progress ? (
          <View style={styles.progress}>
            <TimeProgressBar progress={progress} />
            <View style={styles.progressText}>
              <ThemedText type="small" themeColor="textSecondary">
                {t("common.dueUntil", {
                  date: formatDeadline(dare.deadline),
                })}
              </ThemedText>
              <ThemedText
                type="smallBold"
                style={{ color: theme[UrgencyColors[progress.urgency]] }}
              >
                {progressLabel(progress)}
              </ThemedText>
            </View>
          </View>
        ) : (
          <ThemedText
            type="smallBold"
            style={isOverdue ? { color: theme.dangerText } : undefined}
            themeColor={isOverdue ? undefined : "textSecondary"}
          >
            {/* Running and invited dares show their deadline, others their result */}
            {dare.status === "open" || dare.status === "pending"
              ? t(isOverdue ? "common.overdueSince" : "common.dueUntil", {
                  date: formatDeadline(dare.deadline),
                })
              : t(`dares.status.${dare.status}`)}
          </ThemedText>
        )}
        {actions && <View style={styles.actions}>{actions}</View>}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pressed: {
    opacity: 0.7,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  card: {
    alignSelf: "stretch",
    borderRadius: Spacing.four,
    overflow: "hidden",
  },
  glow: {
    ...StyleSheet.absoluteFill,
    borderRadius: Spacing.four,
    borderWidth: 2,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.one,
  },
  subtitle: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    marginBottom: Spacing.half,
  },
  subtitleText: { flexShrink: 1 },
  titleRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.two,
  },
  titleText: { flex: 1 },
  comments: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
    // Centred on the title's first line (line height 24)
    height: 24,
  },
  title: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: 600,
  },
  progress: {
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  progressText: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: Spacing.two,
  },
});
