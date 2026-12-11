import { getLocale, t } from "../src/i18n";
import type { DarePerson } from "./dares";
import { toError } from "./db";
import { supabase } from "./supabase";

/** Same limit as the database check (dare_comments_body_check). */
export const COMMENT_MAX_LENGTH = 1000;

export type DareComment = {
  id: number;
  dare_id: number;
  author_id: string;
  parent_id: number | null;
  /** Empty once deleted */
  body: string;
  created_at: string;
  deleted_at: string | null;
  author: (DarePerson & { id: string }) | null;
};

/** A top-level comment with all replies below it (oldest first). */
export type CommentThread = {
  comment: DareComment;
  replies: DareComment[];
};

const COMMENT_FIELDS = `id, dare_id, author_id, parent_id, body, created_at, deleted_at,
  author:profiles!dare_comments_author_id_fkey(id, username, display_name, avatar_url)`;

/**
 * One line of plain text: line breaks, tabs and other control characters
 * become spaces (the database rejects them), runs of spaces collapse.
 */
export function cleanCommentText(text: string) {
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/ {2,}/g, " ");
}

/** All comments on a dare, oldest first. */
export async function getComments(dareId: number): Promise<DareComment[]> {
  const { data, error } = await supabase
    .from("dare_comments")
    .select(COMMENT_FIELDS)
    .eq("dare_id", dareId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) throw toError(error);
  return data;
}

/**
 * Group comments into threads: replies (also replies to replies) sit under
 * their top-level comment. Deleted comments without replies are left out.
 */
export function toThreads(comments: DareComment[]): CommentThread[] {
  const byId = new Map(comments.map((c) => [c.id, c]));
  const rootOf = (c: DareComment): number => {
    let current = c;
    // Walk up the parents (guarded against loops, which the database prevents anyway)
    for (let i = 0; current.parent_id !== null && i < 100; i++) {
      const parent = byId.get(current.parent_id);
      if (!parent) break;
      current = parent;
    }
    return current.id;
  };

  const threads = new Map<number, CommentThread>();
  for (const c of comments) {
    if (c.parent_id === null) threads.set(c.id, { comment: c, replies: [] });
  }
  for (const c of comments) {
    if (c.parent_id === null) continue;
    threads.get(rootOf(c))?.replies.push(c);
  }

  const hasLiveReplyBelow = (id: number): boolean =>
    comments.some((c) => c.parent_id === id && !c.deleted_at) ||
    comments.some((c) => c.parent_id === id && hasLiveReplyBelow(c.id));

  return [...threads.values()]
    .map((thread) => ({
      ...thread,
      replies: thread.replies.filter(
        (r) => !r.deleted_at || hasLiveReplyBelow(r.id),
      ),
    }))
    .filter(
      (thread) => !thread.comment.deleted_at || thread.replies.length > 0,
    );
}

/** May I write on this dare? (creator, recipient, friends of the recipient) */
export async function canCommentOnDare(dareId: number) {
  const { data, error } = await supabase.rpc("can_comment_on_dare", {
    target_dare_id: dareId,
  });
  if (error) throw toError(error);
  return data;
}

/** Post a comment (or a reply). Returns the new comment's id. */
export async function addComment(
  dareId: number,
  text: string,
  parentId?: number | null,
): Promise<number | undefined> {
  const body = cleanCommentText(text).trim();
  if (!body) return undefined;
  if (body.length > COMMENT_MAX_LENGTH) {
    throw new Error(t("comments.tooLong", { max: COMMENT_MAX_LENGTH }));
  }

  const { data, error } = await supabase
    .from("dare_comments")
    .insert({ dare_id: dareId, parent_id: parentId ?? null, body })
    .select("id")
    .single();

  if (error?.message === "comment_rate_limit") {
    const next = error.hint ? new Date(error.hint) : null;
    throw new Error(
      next
        ? t("comments.rateLimit", {
            time: next.toLocaleTimeString(getLocale(), {
              hour: "2-digit",
              minute: "2-digit",
            }),
          })
        : t("comments.rateLimitNoTime"),
    );
  }
  // Row Level Security refused: not (or no longer) allowed to write here
  if (error?.code === "42501") throw new Error(t("comments.notAllowed"));
  if (error) throw toError(error);
  return data.id;
}

/** Delete a comment (author, dare creator, dare recipient or admin). */
export async function deleteComment(commentId: number) {
  const { error } = await supabase.rpc("delete_dare_comment", {
    target_comment_id: commentId,
  });
  if (error?.message === "comment_delete_forbidden") {
    throw new Error(t("comments.deleteForbidden"));
  }
  if (error) throw toError(error);
}

/** Am I an admin? (may delete every comment) */
export async function amIAdmin() {
  const { data, error } = await supabase.rpc("is_admin");
  if (error) return false;
  return data;
}

/**
 * "now", "5 min", "3 h", "2 d", then a date. Short, for comment headers.
 * Pass the component's `t` from useI18n(), so it follows language changes.
 */
export function formatCommentTime(
  iso: string,
  translate: typeof t,
  now = Date.now(),
) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return translate("comments.justNow");
  if (minutes < 60) return translate("comments.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return translate("comments.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 7) return translate("comments.daysAgo", { count: days });
  return new Date(iso).toLocaleDateString(getLocale(), {
    day: "numeric",
    month: "short",
  });
}
