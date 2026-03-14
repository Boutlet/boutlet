import type { Avatar, Post, PostDocument, UserKind } from '@prisma/client';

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
export type SafePostWithDocument = ToSafeJson<
  Post & {
    author: UserPreview;
    document: PostDocument;
  }
>;
