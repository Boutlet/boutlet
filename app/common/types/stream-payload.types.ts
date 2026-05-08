import type { ReactionKind } from '@prisma/client';

import type { LockedPaywall } from '~/lib/api/posts/types/post.types';

export type StreamWindow = {
  startedAt: number;
  endedAt: number;
};

export type StreamPostSnapshot = {
  id: string;
  channelId: string | null;
  authorId: string | null;
  title: string | null;
  previewText: string | null;
  status: string;
  visibility: string;
  publishedAt: string | null;
  updatedAt: string;
  commentCount: number;
  reactionCount: number;
  likeCount: number;
};

export type StreamCommentSnapshot = {
  id: string;
  postId: string;
  parentCommentId: string | null;
  rootCommentId: string | null;
  authorId: string | null;
  status: string;
  content: string;
  replyCount: number;
  reactionCount: number;
  likeCount: number;
  createdAt: string;
  updatedAt: string;
};

export type StreamPostOp =
  | {
      op: 'prepend' | 'upsert';
      postId: string;
      post: StreamPostSnapshot;
      lockedPaywallsByPostId: Record<string, Record<string, LockedPaywall>>;
    }
  | {
      op: 'remove';
      postId: string;
    };

export type StreamCommentOp =
  | {
      op: 'push' | 'upsert';
      postId: string;
      commentId: string;
      comment: StreamCommentSnapshot;
    }
  | {
      op: 'remove';
      postId: string;
      commentId: string;
    };

export type StreamReactionSummary = {
  reactionCount: number;
  likeCount: number;
  byKind: Partial<Record<ReactionKind, number>>;
};

export type StreamReactionOp = {
  op: 'sync';
  targetType: 'post' | 'comment';
  targetId: string;
  actorIds: string[];
  summary: StreamReactionSummary;
};

/** Inner `data` field of SSE hub messages for stream topics */
export type StreamQueuePayloadData =
  | { kind: 'post'; bucket: { channelId?: string; postId?: string }; ops: StreamPostOp[] }
  | { kind: 'comment'; bucket: { postId: string }; ops: StreamCommentOp[] }
  | {
      kind: 'reaction';
      bucket: { postId?: string; commentId?: string };
      ops: StreamReactionOp[];
    };
