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
import { supabase } from "@/../utils/supabase";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";

import { useI18n } from "@/i18n";

/** How long a just-sent comment stays highlighted */
const HIGHLIGHT_MS = 2000;

/**
 * Everything the comment section and the input bar of a dare share:
 * the comments (live), who may write and delete, and the reply target.
 */
export function useDareComments(dare: Dare | null | undefined, myId?: string) {
  const { t } = useI18n();
  const dareId = dare?.id;
  const [comments, setComments] = useState<DareComment[] | null>(null);
  const [canWrite, setCanWrite] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [replyTo, setReplyTo] = useState<DareComment | null>(null);
  // The comment I just sent glows briefly
  const [highlightId, setHighlightId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (dareId === undefined) return;
    try {
      const [list, allowed] = await Promise.all([
        getComments(dareId),
        canCommentOnDare(dareId),
      ]);
      setComments(list);
      setCanWrite(allowed);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("comments.loadFailed"));
    }
  }, [dareId, t]);

  // Stay live: new and deleted comments arrive via Realtime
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

  const visible = comments?.filter((c) => !c.deleted_at) ?? [];

  return {
    comments,
    threads: comments ? toThreads(comments) : [],
    /** Comments that aren't deleted */
    count: visible.length,
    byId: new Map((comments ?? []).map((c) => [c.id, c])),
    canWrite,
    canDelete,
    replyTo,
    setReplyTo,
    highlightId,
    send,
    remove,
    error,
  };
}

export type DareCommentsState = ReturnType<typeof useDareComments>;
