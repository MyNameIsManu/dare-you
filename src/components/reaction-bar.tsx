import {
  REACTION_EMOJIS,
  type ReactionCount,
  type ReactionEmoji,
} from "@/../utils/reactions";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/i18n";

/**
 * Emoji reactions under a comment or the description: one chip per emoji
 * ("🔥 3"), mine highlighted. With `onReact`, tapping a chip picks that emoji
 * (tapping mine removes it) and the smiley button opens all six.
 * Without `onReact` (no write access) the chips are read-only.
 * `children` go at the end of the row (e.g. Reply / Delete).
 * The emoji bar's open state comes from outside, so a screen can keep only
 * one open at a time.
 */
export function ReactionBar({
  counts,
  mine,
  onReact,
  pickerOpen = false,
  onPickerOpenChange,
  children,
}: {
  counts: ReactionCount[];
  /** My emoji on this target, if any */
  mine?: string;
  onReact?: (emoji: ReactionEmoji) => void;
  /** Whether the emoji bar is open */
  pickerOpen?: boolean;
  onPickerOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  function pick(emoji: ReactionEmoji) {
    onReact?.(emoji);
    onPickerOpenChange?.(false);
  }

  if (counts.length === 0 && !onReact && !children) return null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        {counts.map(({ emoji, count, mine: isMine }) => (
          <Pressable
            key={emoji}
            onPress={onReact ? () => pick(emoji) : undefined}
            disabled={!onReact}
            accessibilityRole={onReact ? "button" : "text"}
            accessibilityLabel={t(
              isMine ? "reactions.countMine" : "reactions.count",
              { emoji, count },
            )}
            accessibilityState={{ selected: isMine }}
            hitSlop={4}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: isMine
                  ? theme.accentSoft
                  : theme.backgroundElement,
                borderColor: isMine ? theme.accent : "transparent",
              },
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.chipEmoji}>{emoji}</Text>
            <ThemedText
              type="smallBold"
              themeColor={isMine ? "accentText" : "textSecondary"}
            >
              {count}
            </ThemedText>
          </Pressable>
        ))}

        {onReact && (
          <Pressable
            onPress={() => onPickerOpenChange?.(!pickerOpen)}
            accessibilityRole="button"
            accessibilityLabel={t("reactions.add")}
            accessibilityState={{ expanded: pickerOpen }}
            hitSlop={6}
            style={({ pressed }) => [
              styles.chip,
              styles.addButton,
              {
                backgroundColor: pickerOpen
                  ? theme.backgroundSelected
                  : theme.backgroundElement,
              },
              pressed && styles.pressed,
            ]}
          >
            <SymbolView
              name={{
                ios: "face.smiling",
                android: "add_reaction",
                web: "add_reaction",
              }}
              size={16}
              tintColor={theme.textSecondary}
            />
          </Pressable>
        )}

        {children}
      </View>

      {pickerOpen && onReact && (
        <View
          style={[
            styles.picker,
            { backgroundColor: theme.raised, borderColor: theme.glassBorder },
          ]}
          accessibilityRole="menu"
        >
          {REACTION_EMOJIS.map((emoji) => {
            const selected = mine === emoji;
            return (
              <Pressable
                key={emoji}
                onPress={() => pick(emoji)}
                accessibilityRole="button"
                accessibilityLabel={t(
                  selected ? "reactions.remove" : "reactions.pick",
                  { emoji },
                )}
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.pickerItem,
                  selected && { backgroundColor: theme.accentSoft },
                  pressed && styles.pickerPressed,
                ]}
              >
                <Text style={styles.pickerEmoji}>{emoji}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: Spacing.two, marginTop: Spacing.one },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: Spacing.two,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
    height: 28,
    paddingHorizontal: Spacing.two,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipEmoji: { fontSize: 14, lineHeight: 18 },
  addButton: {
    borderColor: "transparent",
    paddingHorizontal: Spacing.two,
  },
  pressed: { opacity: 0.6 },
  picker: {
    flexDirection: "row",
    alignSelf: "flex-start",
    gap: Spacing.one,
    padding: Spacing.one,
    borderRadius: 24,
    borderWidth: 1,
  },
  pickerItem: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  pickerPressed: { transform: [{ scale: 1.2 }] },
  pickerEmoji: { fontSize: 24, lineHeight: 30 },
});
