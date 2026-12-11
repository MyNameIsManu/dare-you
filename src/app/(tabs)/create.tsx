import {
  createDare,
  formatNextDareTime,
  getNextDareAllowedAt,
} from "@/../utils/dares";
import { getProfile, type PublicProfile } from "@/../utils/friends";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChatBubble, useBubbleColors } from "@/components/chat-bubble";
import { DateField } from "@/components/date-field";
import { formatDate } from "@/i18n/format";
import { BigButton } from "@/components/big-button";
import { friendName, RecipientPicker } from "@/components/recipient-picker";
import { ThemedText } from "@/components/themed-text";
import { BottomTabInset, MaxContentWidth, Spacing } from "@/constants/theme";
import { useNow } from "@/hooks/use-now";
import {
  useIsPhoneWeb,
  usePhoneWebPadding,
  useTabHeaderTop,
} from "@/hooks/use-phone-web";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/i18n";
import { GlassScreen } from "@/components/glass-screen";
import { GlassCard, glassSurface } from "@/components/glass-card";
import { ChoiceChip } from "@/components/choice-chip";

type Step = 1 | 2 | 3;

/** Quick deadline choices: days from today. */
const DUE_CHIPS = [
  { days: 0, label: "create.today" },
  { days: 1, label: "create.dueChips.tomorrow" },
  { days: 3, label: "create.dueChips.in3Days" },
  { days: 7, label: "create.dueChips.inWeek" },
] as const;
const IDEAS = [
  "create.ideas.idea1",
  "create.ideas.idea2",
  "create.ideas.idea3",
  "create.ideas.idea4",
  "create.ideas.idea5",
  "create.ideas.idea6",
] as const;
/** The chips shown below the field; "Surprise me" picks from all of IDEAS. */
const SHOWN_IDEAS = IDEAS.slice(0, 3);
const TITLE_MAX = 80;

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export default function CreateScreen() {
  const safeAreaInsets = useSafeAreaInsets();
  const insets = {
    ...safeAreaInsets,
    // The header position comes from useTabHeaderTop() (same on every tab)
    top: 0,
    // The send button below the scroll view carries the tab bar inset
    bottom: Spacing.three,
  };
  const isPhoneWeb = useIsPhoneWeb();
  const phoneWebPadding = usePhoneWebPadding();
  const headerTop = useTabHeaderTop();
  const footerBottom = Platform.select({
    // Phone-sized web: the send button sits above the floating tab bar
    web: isPhoneWeb
      ? phoneWebPadding.paddingBottom - Spacing.one
      : Spacing.four,
    default: safeAreaInsets.bottom + BottomTabInset + Spacing.two,
  });
  const theme = useTheme();
  const { t } = useI18n();
  const bubble = useBubbleColors();
  const [step, setStep] = useState<Step>(1);
  const [query, setQuery] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [friend, setFriend] = useState<PublicProfile | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [today] = useState(startOfToday);
  const [dueDate, setDueDate] = useState(() => addDays(startOfToday(), 1));
  // "Pick a date": show the date picker instead of only the quick chips
  const [customDate, setCustomDate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Daily limit: when daring a friend is possible again (null = now)
  const [nextAllowedAt, setNextAllowedAt] = useState<Date | null>(null);
  const now = useNow();

  // Set by the "Dare" button in the Friends tab: pick that friend right away
  const { friendId } = useLocalSearchParams<{ friendId?: string }>();
  useEffect(() => {
    if (!friendId) return;
    let cancelled = false;
    getProfile(friendId)
      .then((profile) => {
        if (cancelled || !profile) return;
        setFriend(profile);
        setStep(2);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) router.setParams({ friendId: undefined });
      });
    return () => {
      cancelled = true;
    };
  }, [friendId]);

  const loadLimit = useCallback(() => {
    getNextDareAllowedAt()
      .then(setNextAllowedAt)
      // Not critical: the database still enforces the limit on submit
      .catch(() => setNextAllowedAt(null));
  }, []);

  // Check again whenever the tab comes into view
  useFocusEffect(loadLimit);

  const isLimited = nextAllowedAt !== null && nextAllowedAt.getTime() > now;
  const hasTitle = title.trim().length > 0;
  // The description is optional
  const canContinue =
    step === 1 ? friend !== null && !isLimited : step === 2 ? hasTitle : true;
  const canSubmit = !isLimited && friend !== null && hasTitle && !saving;
  const disabled = step === 3 ? !canSubmit : !canContinue;
  const hint = isLimited
    ? t("create.dailyLimit", { time: formatNextDareTime(nextAllowedAt) })
    : step === 1
      ? friend
        ? t("create.step", { n: 1 })
        : t("create.pickFriend")
      : step === 2
        ? hasTitle
          ? t("create.step", { n: 2 })
          : t("create.needTitle")
        : t("create.dailyHint");

  const name = friend ? friendName(friend) : "";
  const submitLabel = saving
    ? t("create.saving")
    : step === 3
      ? t("create.sendTo", { name })
      : t("create.next");

  function goBack() {
    if (step === 1) {
      router.navigate("/");
    } else {
      setStep((step - 1) as Step);
    }
  }

  function surprise() {
    setTitle(t(IDEAS[Math.floor(Math.random() * IDEAS.length)]));
  }

  function handlePrimary() {
    if (step < 3) {
      if (canContinue) setStep((step + 1) as Step);
      return;
    }
    handleSubmit();
  }

  async function handleSubmit() {
    if (!canSubmit || !friend) return;
    setSaving(true);
    setError(null);
    try {
      const id = await createDare({
        title,
        description,
        dueDate,
        // A friend's dare starts as "pending"
        assigneeId: friend?.id,
      });
      // Clear the form for the next dare
      setFriend(null);
      setTitle("");
      setDescription("");
      setDueDate(addDays(startOfToday(), 1));
      setCustomDate(false);
      setShowDetails(false);
      setQuery("");
      setStep(1);
      // Switch to the Dares tab and let it highlight the new dare
      router.navigate({
        pathname: "/",
        params: { highlight: String(id) },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : t("create.saveFailed"));
    } finally {
      setSaving(false);
      // A friend dare starts the 24 h wait; also refreshes after a refusal
      loadLimit();
    }
  }

  const contentPlatformStyle = Platform.select({
    ios: { paddingTop: headerTop },
    android: {
      paddingTop: headerTop,
      paddingLeft: insets.left,
      paddingRight: insets.right,
      paddingBottom: insets.bottom,
    },
    // Bottom space is carried by the footer with the send button
    web: { paddingTop: headerTop, paddingBottom: Spacing.four },
  });

  return (
    <GlassScreen style={styles.screen}>
      <ScrollView
        style={styles.scrollView}
        contentInset={insets}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        contentContainerStyle={[styles.contentContainer, contentPlatformStyle]}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                step === 1 ? t("settings.close") : t("screens.back")
              }
              onPress={goBack}
              style={({ pressed }) => [
                styles.roundButton,
                glassSurface(theme),
                pressed && styles.pressed,
              ]}
            >
              <SymbolView
                name={
                  step === 1
                    ? { ios: "xmark", android: "close", web: "close" }
                    : {
                        ios: "chevron.left",
                        android: "arrow_back",
                        web: "arrow_back",
                      }
                }
                size={18}
                tintColor={theme.text}
              />
            </Pressable>
            <View
              accessibilityRole="progressbar"
              accessibilityLabel={t("create.step", { n: step })}
              style={styles.progress}
            >
              {[1, 2, 3].map((n) => (
                <View
                  key={n}
                  style={[
                    styles.segment,
                    {
                      backgroundColor:
                        n <= step ? theme.accent : theme.backgroundSelected,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.roundButton} />
          </View>

          {step === 1 && (
            <>
              <ThemedText type="title" accessibilityRole="header">
                {t("create.whoTitle")}
              </ThemedText>
              <View style={[styles.search, glassSurface(theme)]}>
                <SymbolView
                  name={{
                    ios: "magnifyingglass",
                    android: "search",
                    web: "search",
                  }}
                  size={18}
                  tintColor={theme.textSecondary}
                />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t("friendPicker.search")}
                  placeholderTextColor={theme.textSecondary}
                  accessibilityLabel={t("friendPicker.searchLabel")}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.searchInput, { color: theme.text }]}
                />
              </View>
              <RecipientPicker
                value={friend}
                query={query}
                onSelect={setFriend}
              />
            </>
          )}

          {step === 2 && (
            <>
              <ThemedText type="title" accessibilityRole="header">
                {t("create.whatTitle", { name })}
              </ThemedText>
              <View>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder={t("create.titlePlaceholder")}
                  placeholderTextColor={theme.textSecondary}
                  maxLength={TITLE_MAX}
                  multiline
                  autoFocus
                  autoCapitalize="sentences"
                  returnKeyType="done"
                  submitBehavior="blurAndSubmit"
                  accessibilityLabel={t("create.challenge")}
                  style={[
                    styles.titleInput,
                    glassSurface(theme),
                    { color: theme.text, borderColor: theme.text },
                  ]}
                />
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  style={styles.counter}
                >
                  {title.length}/{TITLE_MAX}
                </ThemedText>
              </View>
              <View style={styles.block}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t("create.ideasTitle")}
                </ThemedText>
                <View style={styles.chips}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={surprise}
                    style={({ pressed }) => [
                      styles.ideaChip,
                      glassSurface(theme),
                      pressed && styles.pressed,
                    ]}
                  >
                    <SymbolView
                      name={{
                        ios: "dice",
                        android: "casino",
                        web: "casino",
                      }}
                      size={16}
                      tintColor={theme.text}
                    />
                    <ThemedText type="smallBold">
                      {t("create.surprise")}
                    </ThemedText>
                  </Pressable>
                  {SHOWN_IDEAS.map((key) => (
                    <Pressable
                      key={key}
                      accessibilityRole="button"
                      onPress={() => setTitle(t(key))}
                      style={({ pressed }) => [
                        styles.ideaChip,
                        glassSurface(theme),
                        pressed && styles.pressed,
                      ]}
                    >
                      <ThemedText type="smallBold">{t(key)}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          )}

          {step === 3 && (
            <>
              <ThemedText type="title" accessibilityRole="header">
                {t("create.untilWhen")}
              </ThemedText>
              <View style={styles.block}>
                <View accessibilityRole="radiogroup" style={styles.chips}>
                  {DUE_CHIPS.map((chip) => (
                    <ChoiceChip
                      key={chip.days}
                      label={t(chip.label)}
                      selected={
                        !customDate &&
                        dueDate.toDateString() ===
                          addDays(today, chip.days).toDateString()
                      }
                      onPress={() => {
                        setCustomDate(false);
                        setDueDate(addDays(today, chip.days));
                      }}
                    />
                  ))}
                  <ChoiceChip
                    dashed
                    label={t("create.pickDate")}
                    selected={customDate}
                    onPress={() => setCustomDate(true)}
                  />
                </View>
                {customDate && (
                  <View style={styles.dateRow}>
                    <DateField
                      value={dueDate}
                      onChange={setDueDate}
                      minimumDate={today}
                      accessibilityLabel={t("create.dueDate")}
                    />
                  </View>
                )}
                <View style={[styles.infoBox, glassSurface(theme)]}>
                  <SymbolView
                    name={{
                      ios: "clock",
                      android: "schedule",
                      web: "schedule",
                    }}
                    size={18}
                    tintColor={theme.text}
                  />
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    style={styles.infoText}
                  >
                    {t("create.dueOnFriend", {
                      date: formatDate(dueDate),
                      name,
                    })}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.block}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: showDetails }}
                  onPress={() => setShowDetails((v) => !v)}
                  style={({ pressed }) => [
                    styles.detailsRow,
                    glassSurface(theme),
                    pressed && styles.pressed,
                  ]}
                >
                  <SymbolView
                    name={{ ios: "plus", android: "add", web: "add" }}
                    size={18}
                    tintColor={theme.text}
                  />
                  <ThemedText type="smallBold" style={styles.detailsLabel}>
                    {t("create.addDetails")}{" "}
                    <ThemedText type="small" themeColor="textSecondary">
                      · {t("create.optional")}
                    </ThemedText>
                  </ThemedText>
                  <SymbolView
                    name={
                      showDetails
                        ? {
                            ios: "chevron.up",
                            android: "expand_less",
                            web: "expand_less",
                          }
                        : {
                            ios: "chevron.down",
                            android: "expand_more",
                            web: "expand_more",
                          }
                    }
                    size={16}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                {showDetails && (
                  <ChatBubble>
                    <TextInput
                      value={description}
                      onChangeText={setDescription}
                      placeholder={t("create.descriptionPlaceholder")}
                      placeholderTextColor={bubble.meta}
                      multiline
                      textAlignVertical="top"
                      autoCapitalize="sentences"
                      returnKeyType="done"
                      submitBehavior="blurAndSubmit"
                      accessibilityLabel={t("create.descriptionLabel")}
                      style={[styles.descriptionInput, { color: bubble.text }]}
                    />
                  </ChatBubble>
                )}
              </View>

              <View style={styles.block}>
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t("create.previewTitle", { name })}
                </ThemedText>
                <GlassCard style={styles.preview}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t("create.previewFrom")}
                  </ThemedText>
                  <ThemedText type="smallBold" style={styles.previewTitle}>
                    {title.trim()}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t("create.previewDue", { date: formatDate(dueDate) })}
                  </ThemedText>
                </GlassCard>
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: footerBottom }]}>
        {!saving && (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.hint}
          >
            {hint}
          </ThemedText>
        )}
        {error && (
          <ThemedText themeColor="dangerText" style={styles.error}>
            {error}
          </ThemedText>
        )}
        <View style={styles.footerRow}>
          <BigButton
            label={submitLabel}
            busy={saving}
            disabled={disabled}
            onPress={handlePrimary}
          />
        </View>
      </View>
    </GlassScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollView: { flex: 1 },
  contentContainer: {
    flexDirection: "row",
    justifyContent: "center",
  },
  container: {
    // Without a width the container grows to its widest child (e.g. the
    // suggestion chips) and overflows narrow screens on the left
    width: "100%",
    maxWidth: Math.min(560, MaxContentWidth),
    flexGrow: 1,
    gap: Spacing.four,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  roundButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  progress: { flexDirection: "row", gap: 6, width: 120 },
  segment: { flex: 1, height: 5, borderRadius: 3 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    height: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: 26,
  },
  searchInput: { flex: 1, fontSize: 16, height: "100%" },
  block: { gap: Spacing.three },
  counter: { position: "absolute", right: Spacing.three, bottom: Spacing.two },
  detailsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.two,
    height: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: 26,
  },
  detailsLabel: { flex: 1 },
  preview: { gap: Spacing.one },
  previewTitle: { fontSize: 18, lineHeight: 24 },
  titleInput: {
    minHeight: 96,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.five,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.four,
    borderWidth: 2,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: 600,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  ideaChip: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.four,
  },
  descriptionInput: {
    minHeight: 72,
    maxHeight: 240,
    padding: 0,
    fontSize: 16,
    lineHeight: 22,
  },
  dateRow: { alignItems: "flex-start" },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.four,
  },
  infoText: { flex: 1 },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.two,
    alignSelf: "center",
    width: "100%",
    maxWidth: Math.min(560, MaxContentWidth),
  },
  footerRow: { flexDirection: "row" },
  hint: { textAlign: "center" },
  pressed: { opacity: 0.7 },
  error: {
    textAlign: "center",
  },
});
