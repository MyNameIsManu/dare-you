import { toError } from "./db";
import { supabase } from "./supabase";

/** The fixed set for the test phase. Same list as the database check. */
export const REACTION_EMOJIS = ["👍", "❤️", "😂", "😮", "🔥", "👏"] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

export type DareReaction = {
  /** null = on the dare's description */
  comment_id: number | null;
  user_id: string;
  emoji: string;
};

/** One chip under a comment: "🔥 3", highlighted when one of them is mine. */
export type ReactionCount = {
  emoji: ReactionEmoji;
  count: number;
  mine: boolean;
};

/** All reactions on a dare: on its description and on its comments. */
export async function getReactions(dareId: number): Promise<DareReaction[]> {
  const { data, error } = await supabase
    .from("dare_reactions")
    .select("comment_id, user_id, emoji")
    .eq("dare_id", dareId);
  if (error) throw toError(error);
  return data;
}

/**
 * Set my reaction on a comment (or on the description when `commentId` is
 * null). Another emoji replaces mine; null removes it.
 */
export async function setReaction(
  dareId: number,
  commentId: number | null,
  emoji: ReactionEmoji | null,
) {
  const { error } = await supabase.rpc("set_dare_reaction", {
    target_dare_id: dareId,
    target_comment_id: commentId,
    new_emoji: emoji,
  });
  if (error) throw toError(error);
}

/**
 * Count the reactions on one target, in the order of REACTION_EMOJIS.
 * Emojis nobody picked are left out.
 */
export function countReactions(
  reactions: readonly { emoji: string; user_id?: string }[],
  myId?: string,
): ReactionCount[] {
  return REACTION_EMOJIS.map((emoji) => {
    const matching = reactions.filter((r) => r.emoji === emoji);
    return {
      emoji,
      count: matching.length,
      mine: myId !== undefined && matching.some((r) => r.user_id === myId),
    };
  }).filter((r) => r.count > 0);
}
