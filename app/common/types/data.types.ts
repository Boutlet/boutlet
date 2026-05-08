import type {
  Avatar,
  ChannelStatus,
  ChannelVisibility,
  Comment,
  Post,
  PostDocument,
  PostPaywall,
  ReactionKind,
  UserKind,
} from '@prisma/client';

import type { RenderFileCache } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

import type { PaywallOption } from './post-blocks-v1.types';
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

// * 다국어 객체 타입
export type I18n = {
  [languageCode: string]: string;
};

// * Post
export type SafePost = ToSafeJson<
  Post & {
    author: UserPreview;
    channel: ChannelPreview | null;
    document: PostDocument;
    reactions: PostReactionOnlyKind[];
    bookmarks?: PostBookmarkOnlyUserId[];
    paywalls: SafePaywall[];
  }
>;

export type PostReactionOnlyKind = {
  userId: string;
  kind: ReactionKind;
};

export type PostBookmarkOnlyUserId = {
  userId: string;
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

// * Paywall
export type SafePaywall = ToSafeJson<
  PostPaywall & {
    accesses: PaywallAccessPreview[];
    options: PaywallOption[];
  }
>;

export type PaywallAccessPreview = {
  userId: string;
  grantType: string;
  isActive: boolean;
  expiredAt: string | null;
  revokedAt: string | null;
  purchase?: PaywallPurchasePreview;
};

export type PaywallPurchasePreview = {
  optionId: string;
  network: string;
  caip: string;
  chainId: number | null;
  tokenSymbol: string;
  tokenAddress: string | null;
  tokenDecimals: number;
  priceDisplay: string;
  priceAtomic: string;
  payTo: string;
  txHash: string | null;
  createdAt: string;
};

// * Channel
export type ChannelPreview = {
  id: string;
  slug: string;
  name: string;
  nameI18n: I18n | null;
  status: ChannelStatus;
  visibility: ChannelVisibility;
  currentAvatar: {
    renderCache: AvatarOnlyCache | null;
  };
};

export type ChannelData = {
  id: string;
  slug: string;
  name: string;
  nameI18n: I18n | null;
  shortDescription: string | null;
  shortDescriptionI18n: I18n | null;
  description: string | null;
  descriptionI18n: I18n | null;
  kind: string;
  visibility: string;
  joinPolicy: string;
  postingPolicy: string;
  topic: string;
  categories: string[];
  tags: string[];
  currentAvatar: {
    renderCache: AvatarOnlyCache | null;
  } | null;
  coverFile: {
    renderCache: RenderFileCache | null;
  } | null;
  memberCount: number;
  postCount: number;
  trendingScore: number | null;
  trendingCalculatedAt: string | null;
  trendingVersion: number | null;
  lastPostedAt: string | null;
  createdAt: string;
  recentPostCount: number;
};
