import { getFriendLists, type PublicProfile } from "@/../utils/friends";
import { Link, useFocusEffect } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { GlassCard } from "@/components/glass-card";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { t, useI18n } from "@/i18n";

export function friendName(p: PublicProfile) {
  return p.display_name ?? p.username ?? t("common.unknownPerson");
}

/**
 * "Wen forderst du heraus?": the accepted friends as one glass list.
 * The chosen friend gets a filled check circle. `query` filters by name.
 */
export function RecipientPicker({
  value,
  query = "",
  onSelect,
}: {
  value: PublicProfile | null;
  query?: string;
  onSelect: (friend: PublicProfile) => void;
}) {
  const { t } = useI18n(); // re-renders on language change; use this t (the compiler caches the global one)
  const theme = useTheme();
  const [friends, setFriends] = useState<PublicProfile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const lists = await getFriendLists();
      setFriends(lists.friends.map((f) => f.profile));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("friendPicker.loadFailed"));
    }
  }, [t]);

  // Reload when the tab is shown again, e.g. after accepting a friend request
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const needle = query.trim().toLowerCase();
  const shown = (friends ?? []).filter(
    (f) =>
      !needle ||
      friendName(f).toLowerCase().includes(needle) ||
      (f.username ?? "").toLowerCase().includes(needle),
  );

  if (error) {
    return <ThemedText themeColor="dangerText">{error}</ThemedText>;
  }
  if (!friends) return <ActivityIndicator />;

  if (friends.length === 0) {
    return (
      <View style={styles.empty}>
        <ThemedText type="small" themeColor="textSecondary">
          {t("friendPicker.noFriends")}
        </ThemedText>
        <Link href="/friends">
          <ThemedText type="linkPrimary">
            {t("friendPicker.addFriends")}
          </ThemedText>
        </Link>
      </View>
    );
  }

  if (shown.length === 0) {
    return (
      <ThemedText type="small" themeColor="textSecondary">
        {t("friendPicker.noMatch")}
      </ThemedText>
    );
  }

  return (
    <GlassCard padding={0} style={styles.list}>
      <View accessibilityRole="radiogroup">
        {shown.map((friend, index) => {
          const selected = value?.id === friend.id;
          return (
            <Pressable
              key={friend.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={friendName(friend)}
              onPress={() => onSelect(friend)}
              style={({ pressed }) => [
                styles.row,
                index > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: theme.glassBorder,
                },
                pressed && styles.pressed,
              ]}
            >
              <Avatar
                name={friendName(friend)}
                url={friend.avatar_url}
                size={48}
              />
              <View style={styles.names}>
                <ThemedText type="smallBold" numberOfLines={1}>
                  {friendName(friend)}
                </ThemedText>
                {friend.username && (
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    numberOfLines={1}
                  >
                    @{friend.username}
                  </ThemedText>
                )}
              </View>
              <View
                style={[
                  styles.radio,
                  selected
                    ? { backgroundColor: theme.accent }
                    : { borderWidth: 2, borderColor: theme.backgroundSelected },
                ]}
              >
                {selected && (
                  <SymbolView
                    name={{ ios: "checkmark", android: "check", web: "check" }}
                    size={14}
                    tintColor={theme.onAccent}
                  />
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  list: { overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  names: { flex: 1 },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
  empty: { gap: Spacing.one },
});
