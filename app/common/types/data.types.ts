import type {
  Avatar,
  Comment,
  Post,
  PostDocument,
  ReactionKind,
  UserKind,
} from '@prisma/client';

import type { AvatarRenderCache } from './render-cache.types';
import type { ToSafeJson } from './serialize.types';

// * Avatar
export type SafeAvatar = ToSafeJson<Avatar>;
export type AvatarOnlyCache = {
  id: string;
  renderCache: AvatarRenderCache;
};

// * User
export type UserPreview = {
  id: string;
  kind: UserKind;
  email: string;
  displayName: string;
  handle: string;
  bio: string | null;
  currentAvatar: AvatarOnlyCache | null;
};

// * Post
export type SafePost = ToSafeJson<
  Post & {
    author: UserPreview;
    document: PostDocument;
    reactions: PostReactionOnlyKind[];
  }
>;

export type PostReactionOnlyKind = {
  userId: string;
  kind: ReactionKind;
};

// * Comment
// 댓글의 replies는 Post 기준 대댓글까지만 포함 (2depth)
export type SafeComment = ToSafeJson<
  Comment & {
    author: UserPreview;
    replies: ReplyComment[];
    reactions: PostReactionOnlyKind[];
  }
>;

export type ReplyComment = Comment & {
  author: UserPreview;
  reactions: PostReactionOnlyKind[];
};

export type SafeReplyComment = ToSafeJson<ReplyComment>;
