import {
  addComment,
  amIAdmin,
  canCommentOnDare,
  deleteComment,
  getComments,
  toThreads,
  type DareComment,
} from "@/../utils/comments";
import type { Dare } from "@/../utils/dares";
import { useDares } from "@/../utils/dares-context";
import {
  countReactions,
  getReactions,
  setReaction,
  type DareReaction,
  type ReactionEmoji,
} from "@/../utils/reactions";
import { supabase } from "@/../utils/supabase";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { useI18n } from "@/i18n";

/** How long a just-sent comment stays highlighted */
const HIGHLIGHT_MS = 2000;

/**
 * Everything the comment section and the input bar of a dare share:
 * the comments and reactions (live), who may write and delete, and the
 * reply target.
 */
export function useDareComments(dare: Dare | null | undefined, myId?: string) {
  const { t } = useI18n();
  const dareId = dare?.id;
  const [comments, setComments] = useState<DareComment[] | null>(null);
  const [reactions, setReactions] = useState<DareReaction[]>([]);
  const [canWrite, setCanWrite] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [replyTo, setReplyTo] = useState<DareComment | null>(null);
  // The one comment whose emoji bar is open (only one at a time)
  const [pickerFor, setPickerFor] = useState<number | null>(null);
  // The comment I just sent glows briefly
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (dareId === undefined) return;
    try {
      const [list, allowed, reacted] = await Promise.all([
        getComments(dareId),
        canCommentOnDare(dareId),
        getReactions(dareId),
      ]);
      setComments(list);
      setCanWrite(allowed);
      setReactions(reacted);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("comments.loadFailed"));
    }
  }, [dareId, t]);

  // Stay live: comments and reactions arrive via Realtime
  useEffect(() => {
    if (dareId === undefined) return;
    const channel = supabase
      .channel(`comments:${dareId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "dare_comments",
          filter: `dare_id=eq.${dareId}`,
        },
        () => load(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "dare_reactions",
          filter: `dare_id=eq.${dareId}`,
        },
        () => load(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [dareId, load]);

  // Load when the screen opens or comes back into view
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // One of my dares changed (e.g. accepted): reload, which also re-checks
  // whether I may write
  const { onDareChange } = useDares();
  useEffect(() => onDareChange(load), [onDareChange, load]);

  useEffect(() => {
    let cancelled = false;
    amIAdmin().then((admin) => {
      if (!cancelled) setIsAdmin(admin);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Author, dare creator, dare recipient and admins may delete. */
  function canDelete(comment: DareComment) {
    if (comment.deleted_at || !dare || !myId) return false;
    return (
      isAdmin ||
      comment.author_id === myId ||
      dare.creator_id === myId ||
      dare.assignee_id === myId
    );
  }

  async function send(text: string) {
    if (dareId === undefined) return;
    setError(null);
    const id = await addComment(dareId, text, replyTo?.id);
    setReplyTo(null);
    await load();
    if (id !== undefined) {
      setHighlightId(id);
      setTimeout(() => {
        setHighlightId((current) => (current === id ? null : current));
      }, HIGHLIGHT_MS);
    }
    return id;
  }

  async function remove(comment: DareComment) {
    setError(null);
    try {
      await deleteComment(comment.id);
      if (replyTo?.id === comment.id) setReplyTo(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.somethingWentWrong"));
    } finally {
      await load();
    }
  }

  /** The chips under a comment, or under the description (commentId null). */
  function reactionsFor(commentId: number | null) {
    return countReactions(
      reactions.filter((r) => r.comment_id === commentId),
      myId,
    );
  }

  /** My current emoji on a comment (or the description), if any. */
  function myReaction(commentId: number | null) {
    return reactions.find(
      (r) => r.comment_id === commentId && r.user_id === myId,
    )?.emoji;
  }

  /**
   * Tap on an emoji: set it, switch to it, or (same one again) remove it.
   * Shows the change right away and undoes it if the database refuses.
   */
  async function react(commentId: number | null, emoji: ReactionEmoji) {
    if (dareId === undefined || !myId) return;
    const next = myReaction(commentId) === emoji ? null : emoji;
    setReactions((current) => [
      ...current.filter(
        (r) => !(r.comment_id === commentId && r.user_id === myId),
      ),
      ...(next ? [{ comment_id: commentId, user_id: myId, emoji: next }] : []),
    ]);
    try {
      await setReaction(dareId, commentId, next);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("common.somethingWentWrong"));
      await load();
    }
  }

  const visible = comments?.filter((c) => !c.deleted_at) ?? [];

  return {
    comments,
    threads: comments ? toThreads(comments) : [],
    /** Comments that aren't deleted */
    count: visible.length,
    byId: new Map((comments ?? []).map((c) => [c.id, c])),
    canWrite,
    canDelete,
    reactionsFor,
    myReaction,
    react,
    pickerFor,
    setPickerFor,
    replyTo,
    setReplyTo,
    highlightId,
    send,
    remove,
    error,
  };
}

export type DareCommentsState = ReturnType<typeof useDareComments>;
