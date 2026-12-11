import {
  cleanCommentText,
  COMMENT_MAX_LENGTH,
  formatCommentTime,
  type DareComment,
} from "@/../utils/comments";
import { personName, type Dare } from "@/../utils/dares";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/avatar";
import { ReactionBar } from "@/components/reaction-bar";
import { glassSurface } from "@/components/glass-card";
import { ThemedText } from "@/components/themed-text";
import { MaxContentWidth, Spacing } from "@/constants/theme";
import type { DareCommentsState } from "@/hooks/use-dare-comments";
import { useKeyboardInset } from "@/hooks/use-keyboard-inset";
import { useNow } from "@/hooks/use-now";
import { useTheme } from "@/hooks/use-theme";
import { useI18n } from "@/i18n";

/** Show the character counter from here on */
const COUNTER_FROM = COMMENT_MAX_LENGTH - 100;

/**
 * The comment section of a dare: the description pinned on top, then the
 * comments, each with its replies one step indented.
 */
export function CommentSection({
  dare,
  state,
  onReply,
}: {
  dare: Dare;
  state: DareCommentsState;
  /** A reply was started: focus the input bar */
  onReply: () => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold" style={styles.heading}>
        {state.count > 0
          ? t("comments.titleCount", { count: state.count })
          : t("comments.title")}
      </ThemedText>

      {/* The description, pinned: answering it = writing a top-level comment */}
      {dare.description && (
        <View style={[styles.pinned, glassSurface(theme)]}>
          <View style={styles.pinnedLabel}>
            <SymbolView
              name={{ ios: "pin.fill", android: "push_pin", web: "push_pin" }}
              size={12}
              tintColor={theme.textSecondary}
            />
            <ThemedText type="small" themeColor="textSecondary">
              {t("comments.pinned")}
            </ThemedText>
          </View>
          <View style={styles.row}>
            <Avatar
              name={personName(dare.creator)}
              url={dare.creator?.avatar_url}
              size={32}
            />
            <View style={styles.bubble}>
              <ThemedText type="smallBold" numberOfLines={1}>
                {personName(dare.creator)}
              </ThemedText>
              <ThemedText selectable>{dare.description}</ThemedText>
            </View>
          </View>
        </View>
      )}

      {state.comments === null && !state.error && <ActivityIndicator />}

      {state.comments !== null &&
        state.threads.length === 0 &&
        (state.canWrite ? (
          <ThemedText type="small" themeColor="textSecondary">
            {t("comments.empty")}
          </ThemedText>
        ) : null)}

      {state.threads.map(({ comment, replies }) => (
        <View key={comment.id} style={styles.thread}>
          <CommentItem
            comment={comment}
            state={state}
            onReply={onReply}
            size={32}
          />
          {replies.length > 0 && (
            <View style={styles.replies}>
              {replies.map((reply) => (
                <CommentItem
                  key={reply.id}
                  comment={reply}
                  state={state}
                  onReply={onReply}
                  size={24}
                  // A reply to a reply names whom it answers
                  replyingTo={
                    reply.parent_id !== comment.id && reply.parent_id !== null
                      ? state.byId.get(reply.parent_id)
                      : undefined
                  }
                />
              ))}
            </View>
          )}
        </View>
      ))}

      {/* Friends of only the creator can read along but not write */}
      {state.comments !== null && !state.canWrite && (
        <ThemedText type="small" themeColor="textSecondary">
          {t("comments.readOnly", { name: personName(dare.assignee) })}
        </ThemedText>
      )}

      {state.error && (
        <ThemedText type="small" themeColor="dangerText">
          {state.error}
        </ThemedText>
      )}
    </View>
  );
}

function CommentItem({
  comment,
  state,
  onReply,
  size,
  replyingTo,
}: {
  comment: DareComment;
  state: DareCommentsState;
  onReply: () => void;
  size: number;
  replyingTo?: DareComment;
}) {
  const { t } = useI18n();
  const theme = useTheme();
  const now = useNow();
  const name = personName(comment.author);
  const highlighted = state.highlightId === comment.id;

  // Just sent: fade a soft accent background in, hold, fade out
  const glow = useSharedValue(0);
  useEffect(() => {
    if (!highlighted) return;
    glow.set(
      withSequence(
        withTiming(1, { duration: 250 }),
        withDelay(1000, withTiming(0, { duration: 750 })),
      ),
    );
  }, [highlighted, glow]);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.get() }));

  if (comment.deleted_at) {
    return (
      <View style={styles.row}>
        <View style={{ width: size }} />
        <ThemedText
          type="small"
          themeColor="textSecondary"
          style={styles.deleted}
        >
          {t("comments.deleted")}
        </ThemedText>
      </View>
    );
  }

  function confirmDelete() {
    const title = t("comments.deleteConfirm");
    const message = t("comments.deleteHint");
    const doDelete = () => state.remove(comment);

    if (Platform.OS === "web") {
      if (globalThis.confirm(`${title}\n\n${message}`)) doDelete();
      return;
    }
    Alert.alert(title, message, [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("comments.delete"), style: "destructive", onPress: doDelete },
    ]);
  }

  const isReplyTarget = state.replyTo?.id === comment.id;

  return (
    <View style={styles.row}>
      <Animated.View
        pointerEvents="none"
        style={[styles.glow, { backgroundColor: theme.accentSoft }, glowStyle]}
      />
      <Avatar name={name} url={comment.author?.avatar_url} size={size} />
      <View style={styles.bubble}>
        <View style={styles.meta}>
          <ThemedText type="smallBold" numberOfLines={1} style={styles.name}>
            {name}
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {formatCommentTime(comment.created_at, t, now)}
          </ThemedText>
        </View>
        <ThemedText selectable>
          {replyingTo && (
            <ThemedText themeColor="accentText" style={styles.mention}>
              @{personName(replyingTo.author)}{" "}
            </ThemedText>
          )}
          {comment.body}
        </ThemedText>

        {/* Reactions, then Reply / Delete in the same row */}
        <ReactionBar
          counts={state.reactionsFor(comment.id)}
          mine={state.myReaction(comment.id)}
          onReact={
            state.canWrite
              ? (emoji) => state.react(comment.id, emoji)
              : undefined
          }
          // Opening this bar closes the one on any other comment
          pickerOpen={state.pickerFor === comment.id}
          onPickerOpenChange={(open) =>
            state.setPickerFor(open ? comment.id : null)
          }
        >
          <View style={styles.actions}>
            {state.canWrite && (
              <Pressable
                onPress={() => {
                  state.setReplyTo(comment);
                  onReply();
                }}
                accessibilityRole="button"
                accessibilityLabel={t("comments.replyTo", { name })}
                hitSlop={8}
              >
                <ThemedText
                  type="smallBold"
                  themeColor={isReplyTarget ? "accentText" : "textSecondary"}
                >
                  {t("comments.reply")}
                </ThemedText>
              </Pressable>
            )}
            {state.canDelete(comment) && (
              <Pressable
                onPress={confirmDelete}
                accessibilityRole="button"
                hitSlop={8}
              >
                <ThemedText type="smallBold" themeColor="textSecondary">
                  {t("comments.delete")}
                </ThemedText>
              </Pressable>
            )}
          </View>
        </ReactionBar>
      </View>
    </View>
  );
}

/**
 * The input bar at the bottom of the dare screen. One line of plain text:
 * line breaks are removed, Enter sends.
 */
export function CommentComposer({
  state,
  inputRef,
  onSent,
}: {
  state: DareCommentsState;
  inputRef: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
  /** A comment was posted; `wasReply` = it went into an existing thread */
  onSent?: (wasReply: boolean) => void;
}) {
  const theme = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardInset();
  // Sit right on the keyboard when it's open, above the home indicator when not
  const restingBottom = Math.max(insets.bottom, Spacing.two);
  const bottomStyle = useAnimatedStyle(() => ({
    paddingBottom: Math.max(keyboard.get() + Spacing.two, restingBottom),
  }));
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSend = text.trim().length > 0 && !sending;

  async function send() {
    if (!canSend) return;
    setSending(true);
    setError(null);
    const wasReply = state.replyTo !== null;
    try {
      await state.send(text);
      setText("");
      Keyboard.dismiss();
      onSent?.(wasReply);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.somethingWentWrong"));
    } finally {
      setSending(false);
    }
  }

  const replyName = state.replyTo ? personName(state.replyTo.author) : null;

  return (
    <Animated.View
      style={[
        styles.composer,
        {
          borderTopColor: theme.backgroundSelected,
          backgroundColor: theme.background,
        },
        bottomStyle,
      ]}
    >
      <View style={styles.composerInner}>
        {replyName && (
          <View style={styles.replyBanner}>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              numberOfLines={1}
              style={styles.name}
            >
              {t("comments.replyingTo", { name: replyName })}
            </ThemedText>
            <Pressable
              onPress={() => state.setReplyTo(null)}
              accessibilityRole="button"
              accessibilityLabel={t("comments.cancelReply")}
              hitSlop={8}
            >
              <SymbolView
                name={{ ios: "xmark", android: "close", web: "close" }}
                size={14}
                tintColor={theme.textSecondary}
              />
            </Pressable>
          </View>
        )}

        {error && (
          <ThemedText type="small" themeColor="dangerText">
            {error}
          </ThemedText>
        )}

        <View style={styles.inputRow}>
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={(value) => {
              setText(cleanCommentText(value));
              setError(null);
            }}
            placeholder={
              replyName
                ? t("comments.replyPlaceholder", { name: replyName })
                : t("comments.placeholder")
            }
            placeholderTextColor={theme.textSecondary}
            maxLength={COMMENT_MAX_LENGTH}
            // Wraps long text, but Enter sends instead of adding a line break
            multiline
            submitBehavior="submit"
            returnKeyType="send"
            onSubmitEditing={send}
            autoCapitalize="sentences"
            accessibilityLabel={t("comments.placeholder")}
            style={[styles.input, glassSurface(theme), { color: theme.text }]}
          />
          <Pressable
            onPress={send}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel={t("comments.send")}
            style={[
              styles.sendButton,
              { backgroundColor: theme.accent },
              !canSend && styles.disabled,
            ]}
          >
            {sending ? (
              <ActivityIndicator color={theme.onAccent} size="small" />
            ) : (
              <SymbolView
                name={{ ios: "arrow.up", android: "send", web: "send" }}
                size={18}
                tintColor={theme.onAccent}
              />
            )}
          </Pressable>
        </View>

        {text.length >= COUNTER_FROM && (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            style={styles.counter}
          >
            {text.length} / {COMMENT_MAX_LENGTH}
          </ThemedText>
        )}
      </View>
    </Animated.View>
  );
}

/** Focus the input bar from elsewhere (e.g. after tapping "Reply"). */
export function useComposerRef() {
  return useRef<React.ComponentRef<typeof TextInput>>(null);
}

const styles = StyleSheet.create({
  section: { gap: Spacing.three },
  heading: { fontSize: 18, lineHeight: 22 },
  pinned: {
    padding: Spacing.three,
    borderRadius: Spacing.four,
    gap: Spacing.two,
  },
  pinnedLabel: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.one,
  },
  thread: { gap: Spacing.two },
  replies: {
    // Indent replies under the top-level avatar
    marginLeft: 32 + Spacing.two,
    gap: Spacing.two,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Spacing.two,
  },
  // Highlight behind a just-sent comment, a little larger than the row
  glow: {
    position: "absolute",
    top: -Spacing.one,
    bottom: -Spacing.one,
    left: -Spacing.two,
    right: -Spacing.two,
    borderRadius: Spacing.three,
  },
  bubble: { flex: 1, gap: Spacing.half },
  meta: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: Spacing.two,
  },
  name: { flexShrink: 1 },
  mention: { fontWeight: 600 },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.three,
    // A little space after the reaction chips
    marginLeft: Spacing.one,
  },
  deleted: { fontStyle: "italic" },
  composer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  composerInner: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    gap: Spacing.one,
  },
  replyBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 16,
    lineHeight: 20,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  disabled: { opacity: 0.4 },
  counter: { textAlign: "right" },
});
