import type { ReactionKind } from '@prisma/client';

import type { CommentDTO } from '~/lib/posts/comments';
import { isReactionKind, REACTION_KINDS } from '~/lib/posts/reactions/reaction-meta';

export const COMMENT_MAX_LENGTH = 400;
export const commentLength = (content: string) => Array.from(content).length;
export function parseCommentMentions(content: string) {
  return content
    .split(/(@\{[^{}\s]+\})/g)
    .filter(Boolean)
    .map((text) => {
      const match = /^@\{([^{}\s]+)\}$/.exec(text);
      return match ? { text: `@${match[1]}`, handle: match[1] } : { text, handle: null };
    });
}
export function commentPermissions(comment: CommentDTO, viewer: { id: string } | null) {
  const own = !!viewer && viewer.id === comment.authorId;
  return {
    edit: own,
    remove: own,
    report: !own,
  };
}
export function getCommentReactions(comment: CommentDTO, viewerId: string | null) {
  const counts = new Map<ReactionKind, number>();
  const selected = new Set<ReactionKind>();
  for (const reaction of comment.reactions) {
    if (!isReactionKind(reaction.kind)) continue;
    counts.set(reaction.kind, (counts.get(reaction.kind) ?? 0) + 1);
    if (reaction.userId === viewerId) selected.add(reaction.kind);
  }
  return {
    selected: [...selected],
    counts: REACTION_KINDS.filter((kind) => counts.has(kind))
      .map((kind) => ({ kind, count: counts.get(kind)! }))
      .sort((a, b) => b.count - a.count),
  };
}

/** Once a locally submitted reply appears, keep its parent open after confirmation. */
export function rememberPendingReplyThreads(
  previous: ReadonlySet<string>,
  comments: readonly CommentDTO[],
  repliesByParent: Record<string, { items: readonly CommentDTO[] }>,
): ReadonlySet<string> {
  let next: Set<string> | null = null;
  for (const parent of comments) {
    const replies = repliesByParent[parent.id]?.items ?? parent.replies;
    if (
      !previous.has(parent.id) &&
      replies.some((reply) => reply.pending || reply.failed)
    ) {
      next ??= new Set(previous);
      next.add(parent.id);
    }
  }
  return next ?? previous;
}
