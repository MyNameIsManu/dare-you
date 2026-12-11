import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "@/../utils/auth-context";
import {
  pickAvatarPhoto,
  removeAvatar,
  uploadAvatar,
  type AvatarPhoto,
  type CropRect,
} from "@/../utils/avatar";
import { getProfile, type PublicProfile } from "@/../utils/friends";
import { Avatar } from "@/components/avatar";
import { AvatarCropper } from "@/components/avatar-cropper";
import { glassSurface } from "@/components/glass-card";
import { SegmentedControl } from "@/components/segmented-control";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { THEME_MODES, useTheme, useThemeMode } from "@/hooks/use-theme";
import { LANGUAGES, LANGUAGE_NAMES, useI18n } from "@/i18n";

const ANIMATION_MS = 250;
const MAX_WIDTH = 340;

type SettingsState = {
  open: () => void;
  close: () => void;
  /** My own profile (null until loaded); shared by the header avatar and the sidebar */
  myProfile: PublicProfile | null;
  /** Update my profile locally after a change, e.g. a new avatar */
  setMyProfile: (profile: PublicProfile) => void;
  refreshMyProfile: () => void;
};
const SettingsContext = createContext<SettingsState | null>(null);

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context)
    throw new Error("useSettings must be used inside <SettingsProvider>");
  return context;
}

/** Provides open()/close() and renders the sidebar once for the whole app. */
export function SettingsProvider({ children }: PropsWithChildren) {
  // `mounted` keeps the Modal around until the slide-out has finished
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const { session } = useAuth();
  const myId = session?.user.id;
  const [loadedProfile, setMyProfile] = useState<PublicProfile | null>(null);
  // After sign-out or an account switch, the loaded profile isn't mine anymore
  const myProfile = loadedProfile?.id === myId ? loadedProfile : null;

  const refreshMyProfile = useCallback(() => {
    if (!myId) return;
    getProfile(myId)
      .then(setMyProfile)
      .catch(() => {}); // Falls back to the name saved at sign-up
  }, [myId]);

  // Load after sign-in
  useEffect(() => {
    refreshMyProfile();
  }, [refreshMyProfile]);

  const open = useCallback(() => {
    setMounted(true);
    setIsOpen(true);
    refreshMyProfile(); // name or photo may have changed on another device
  }, [refreshMyProfile]);
  const close = useCallback(() => setIsOpen(false), []);
  const handleClosed = useCallback(() => setMounted(false), []);

  return (
    <SettingsContext.Provider
      value={{ open, close, myProfile, setMyProfile, refreshMyProfile }}
    >
      {children}
      {mounted && (
        <SettingsDrawer
          isOpen={isOpen}
          onClose={close}
          onClosed={handleClosed}
        />
      )}
    </SettingsContext.Provider>
  );
}

/** Round button that opens the sidebar: a gear, or the user's avatar. */
export function SettingsButton({
  variant = "gear",
}: {
  variant?: "gear" | "avatar";
}) {
  const { open, myProfile } = useSettings();
  const { t } = useI18n();
  const theme = useTheme();
  const { session } = useAuth();
  const meta = session?.user.user_metadata;
  const name: string =
    myProfile?.display_name ?? meta?.display_name ?? meta?.username ?? "?";

  if (variant === "avatar" && myProfile?.avatar_url) {
    return (
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t("settings.open")}
        hitSlop={8}
        style={({ pressed }) => [
          styles.avatarButton,
          glassSurface(theme),
          pressed && styles.pressed,
        ]}
      >
        <Avatar name={name} url={myProfile.avatar_url} size={44} />
      </Pressable>
    );
  }

  if (variant === "avatar") {
    return (
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t("settings.open")}
        hitSlop={8}
        style={({ pressed }) => [
          styles.avatarButton,
          glassSurface(theme),
          pressed && styles.pressed,
        ]}
      >
        <ThemedText style={styles.avatarLetter}>
          {name.trim()[0]?.toUpperCase() ?? "?"}
        </ThemedText>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={t("settings.open")}
      hitSlop={8}
      style={({ pressed }) => [
        styles.gear,
        { backgroundColor: theme.backgroundElement },
        pressed && styles.pressed,
      ]}
    >
      <SymbolView
        name={{ ios: "gearshape", android: "settings", web: "settings" }}
        size={20}
        tintColor={theme.text}
      />
    </Pressable>
  );
}

function SettingsDrawer({
  isOpen,
  onClose,
  onClosed,
}: {
  isOpen: boolean;
  onClose: () => void;
  onClosed: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(MAX_WIDTH, width * 0.85);
  const { t, language, setLanguage } = useI18n();
  const { mode: themeMode, setMode: setThemeMode } = useThemeMode();
  const { session } = useAuth();
  const { myProfile: profile, setMyProfile } = useSettings();
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  // Picked photo waiting in the round crop screen
  const [cropping, setCropping] = useState<AvatarPhoto | null>(null);

  /** Step 1: pick a photo, then show the crop screen. */
  async function changePhoto() {
    setPhotoError(null);
    try {
      const photo = await pickAvatarPhoto();
      if (photo) setCropping(photo);
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : t("settings.photoFailed"));
    }
  }

  /** Step 2: the circle was placed; cut out, upload, show. */
  async function savePhoto(crop: CropRect) {
    const photo = cropping;
    setCropping(null);
    if (!photo) return;
    setPhotoBusy(true);
    try {
      const url = await uploadAvatar(photo, crop);
      if (profile) setMyProfile({ ...profile, avatar_url: url });
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : t("settings.photoFailed"));
    } finally {
      setPhotoBusy(false);
    }
  }

  async function deletePhoto() {
    setPhotoError(null);
    setPhotoBusy(true);
    try {
      await removeAvatar();
      if (profile) setMyProfile({ ...profile, avatar_url: null });
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : t("settings.photoFailed"));
    } finally {
      setPhotoBusy(false);
    }
  }

  // 0 = hidden, 1 = fully open
  const progress = useSharedValue(0);
  const closedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (closedTimer.current) clearTimeout(closedTimer.current);
    progress.value = withTiming(isOpen ? 1 : 0, { duration: ANIMATION_MS });
    // Unmount after sliding out (a timer is simpler than a worklet callback)
    if (!isOpen) closedTimer.current = setTimeout(onClosed, ANIMATION_MS);
    return () => {
      if (closedTimer.current) clearTimeout(closedTimer.current);
    };
  }, [isOpen, onClosed, progress]);

  // Signed out (e.g. via the button below): don't leave the drawer over the sign-in screen
  const signedIn = !!session;
  useEffect(() => {
    if (!signedIn) onClose();
  }, [signedIn, onClose]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: progress.value * 0.4,
  }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.value) * panelWidth }],
  }));

  // Until the profile has loaded, use what was saved at sign-up
  const meta = session?.user.user_metadata;
  const username: string | undefined = profile?.username ?? meta?.username;
  const name: string =
    profile?.display_name ?? meta?.display_name ?? username ?? "";

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("settings.close")}
        />
      </Animated.View>

      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.panel,
          {
            width: panelWidth,
            backgroundColor: theme.background,
            paddingTop: insets.top + Spacing.three,
            paddingBottom: insets.bottom + Spacing.three,
          },
          panelStyle,
        ]}
      >
        <View style={styles.header}>
          <ThemedText type="smallBold" themeColor="textSecondary">
            {t("settings.title").toUpperCase()}
          </ThemedText>
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("settings.close")}
            hitSlop={8}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <SymbolView
              name={{ ios: "xmark", android: "close", web: "close" }}
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>
        </View>

        {/* Who is signed in */}
        <View style={styles.user}>
          {/* Tap the picture to choose a new one */}
          <Pressable
            onPress={changePhoto}
            disabled={photoBusy}
            accessibilityRole="button"
            accessibilityLabel={t("settings.changePhoto")}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Avatar name={name} url={profile?.avatar_url} size={88} />
            <View
              style={[
                styles.cameraBadge,
                {
                  backgroundColor: theme.accent,
                  borderColor: theme.background,
                },
              ]}
            >
              <SymbolView
                name={{
                  ios: "camera.fill",
                  android: "photo_camera",
                  web: "photo_camera",
                }}
                size={14}
                tintColor={theme.onAccent}
              />
            </View>
            {photoBusy && (
              <View style={styles.photoBusy}>
                <ActivityIndicator color="#fff" />
              </View>
            )}
          </Pressable>
          {/* Tap the name to see your own profile */}
          <Pressable
            onPress={() => {
              const myId = session?.user.id;
              if (!myId) return;
              onClose();
              router.push({ pathname: "/profile/[id]", params: { id: myId } });
            }}
            accessibilityRole="link"
            accessibilityHint={t("settings.openProfile")}
            hitSlop={6}
            style={({ pressed }) => [styles.names, pressed && styles.pressed]}
          >
            <ThemedText style={styles.name} numberOfLines={1}>
              {name}
            </ThemedText>
            {username && (
              <ThemedText
                type="small"
                themeColor="textSecondary"
                numberOfLines={1}
              >
                @{username}
              </ThemedText>
            )}
          </Pressable>
          <View style={styles.photoActions}>
            <Pressable
              onPress={changePhoto}
              disabled={photoBusy}
              hitSlop={6}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <ThemedText type="smallBold" style={{ color: theme.accent }}>
                {profile?.avatar_url
                  ? t("settings.changePhoto")
                  : t("settings.addPhoto")}
              </ThemedText>
            </Pressable>
            {profile?.avatar_url && (
              <Pressable
                onPress={deletePhoto}
                disabled={photoBusy}
                hitSlop={6}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t("settings.removePhoto")}
                </ThemedText>
              </Pressable>
            )}
          </View>
          {photoError && (
            <ThemedText type="small" style={{ color: theme.danger }}>
              {photoError}
            </ThemedText>
          )}
        </View>

        <View
          style={[
            styles.divider,
            { backgroundColor: theme.backgroundSelected },
          ]}
        />

        <View style={styles.setting}>
          <ThemedText type="smallBold">{t("settings.language")}</ThemedText>
          <SegmentedControl
            options={LANGUAGES}
            value={language}
            onChange={setLanguage}
            getLabel={(l) => LANGUAGE_NAMES[l]}
            size="small"
          />
        </View>

        <View style={styles.setting}>
          <ThemedText type="smallBold">{t("settings.theme")}</ThemedText>
          <SegmentedControl
            options={THEME_MODES}
            value={themeMode}
            onChange={setThemeMode}
            getLabel={(m) =>
              t(
                m === "system"
                  ? "settings.themeSystem"
                  : m === "light"
                    ? "settings.themeLight"
                    : "settings.themeDark",
              )
            }
            size="small"
          />
        </View>

        <View style={styles.account}>
          {session?.user.email && (
            <ThemedText type="small" themeColor="textSecondary">
              {t("auth.signedInAs", { email: session.user.email })}
            </ThemedText>
          )}
          <SignOutButton />
        </View>
      </Animated.View>
      {cropping && (
        <AvatarCropper
          source={cropping}
          onCancel={() => setCropping(null)}
          onConfirm={savePhoto}
        />
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  avatarButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: { fontSize: 16, lineHeight: 22, fontWeight: 700 },
  cameraBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  photoBusy: {
    ...StyleSheet.absoluteFill,
    borderRadius: 44,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  photoActions: {
    flexDirection: "row",
    gap: Spacing.four,
  },
  pressed: {
    opacity: 0.6,
  },
  gear: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#000",
  },
  panel: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
    borderTopLeftRadius: Spacing.four,
    borderBottomLeftRadius: Spacing.four,
    boxShadow: "-4px 0 24px rgba(0,0,0,0.2)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  user: {
    alignItems: "center",
    gap: Spacing.three,
  },
  names: {
    alignItems: "center",
    gap: Spacing.half,
    maxWidth: "100%",
  },
  name: {
    fontSize: 20,
    lineHeight: 28,
    fontWeight: 600,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  account: {
    marginTop: "auto",
    alignItems: "center",
    gap: Spacing.two,
  },
  setting: {
    gap: Spacing.two,
    alignItems: "flex-start",
  },
});
