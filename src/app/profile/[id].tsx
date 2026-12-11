import {
  getProfile,
  isAdminAccount,
  type PublicProfile,
} from "@/../utils/friends";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import { Avatar } from "@/components/avatar";
import { FriendshipActions } from "@/components/friendship-actions";
import { ThemedText } from "@/components/themed-text";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/i18n";

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  const { t } = useI18n(); // re-renders on language change; use this t (the compiler caches the global one)
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Admins get a golden ring and an "Admin" label (only on this page)
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let cancelled = false;

    isAdminAccount(id).then((admin) => {
      if (!cancelled) setIsAdmin(admin);
    });

    getProfile(id)
      .then((found) => {
        if (!cancelled) setProfile(found);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : t("profile.loadFailed"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, t]);

  const name = profile?.display_name ?? profile?.username ?? "";

  return (
    <>
      {/* Header title follows the loaded name */}
      <Stack.Screen
        options={{
          title: profile?.username
            ? `@${profile.username}`
            : t("screens.profile"),
        }}
      />

      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
      >
        {loading ? (
          <ActivityIndicator style={styles.spinner} />
        ) : error ? (
          <ThemedText themeColor="dangerText" style={styles.error}>
            {error}
          </ThemedText>
        ) : !profile ? (
          <ThemedText themeColor="textSecondary">
            {t("profile.notFound")}
          </ThemedText>
        ) : (
          <View style={styles.header}>
            <View style={styles.avatar}>
              <Avatar
                name={name}
                url={profile.avatar_url}
                size={96}
                admin={isAdmin}
                label={t("profile.admin")}
              />
            </View>

            <ThemedText type="subtitle" style={styles.center}>
              {name}
            </ThemedText>
            {profile.username && (
              <ThemedText themeColor="textSecondary">
                @{profile.username}
              </ThemedText>
            )}

            {/* Placeholder until profiles show more (e.g. public dares) */}
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={[styles.center, styles.construction]}
            >
              {t("profile.underConstruction")}
            </ThemedText>

            <FriendshipActions profile={profile} />
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: "center",
    padding: Spacing.four,
    paddingTop: Spacing.six,
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
  },
  spinner: {
    marginTop: Spacing.six,
  },
  error: {
    textAlign: "center",
  },
  header: {
    alignItems: "center",
    gap: Spacing.two,
  },
  avatar: {
    // Room for the "Admin" label hanging off the bottom of the avatar
    marginBottom: Spacing.four,
  },
  center: {
    textAlign: "center",
  },
  construction: {
    marginVertical: Spacing.three,
  },
});
