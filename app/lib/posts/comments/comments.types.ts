import type { ReactionKind } from '@prisma/client';

import type { AvatarRenderCache } from '~/common/types/render-cache.types';

export type CommentAuthor = {
  id: string;
  displayName: string | null;
  handle: string | null;
  kind?: string;
  currentAvatar?: { renderCache: AvatarRenderCache | null } | null;
};
export type CommentDTO = {
  id: string;
  postId: string;
  authorId: string | null;
  parentCommentId: string | null;
  author: CommentAuthor | null;
  content: string;
  status: 'ACTIVE' | 'HIDDEN' | 'DELETED';
  createdAt: string;
  updatedAt: string;
  editedAt: string | null;
  replyCount: number;
  reactionCount: number;
  reactions: Array<{ userId: string; kind: ReactionKind }>;
  replies: CommentDTO[];
  pending?: boolean;
  failed?: boolean;
  error?: string;
  postCommentCount?: number;
  parentReplyCount?: number;
};
export type CommentsPage = { items: CommentDTO[]; cursor: string | null };
export type CommentQueryStatus = 'idle' | 'loading' | 'success' | 'error';
export type RepliesSnapshot = {
  items: CommentDTO[];
  status: CommentQueryStatus;
  error: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  loaded: boolean;
};
export type CommentComposerMode =
  | { type: 'create' }
  | { type: 'reply' | 'edit'; commentId: string };
export type CommentsSnapshot = {
  comments: CommentDTO[];
  status: CommentQueryStatus;
  error: string | null;
  mutationError: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  repliesByParent: Record<string, RepliesSnapshot>;
  draft: string;
  mode: CommentComposerMode;
};
export type CreateCommentInput = { content: string; parentCommentId?: string };
export type DeleteCommentResult = {
  commentId: string;
  deletedCommentIds: string[];
  deletedCount: number;
  postCommentCount?: number;
};
