import type {
  Avatar,
  ChannelEventType,
  ChannelMemberRole,
  ChannelMemberStatus,
  ChannelRequestStatus,
  ChannelRequestType,
  Comment,
  CommentStatus,
  NotificationKind,
  NotificationStatus,
  Post,
  PostCurationPool,
  PostDocument,
  PostPaywall,
  ReactionKind,
  UserAccountKind,
  UserKind,
  UserRole,
} from '@prisma/client';

import type { ReactionSummary } from '~/lib/posts/reactions/reaction-summary';

import type { NotificationTemplateKey } from '../notification-template-keys';
import type { PaywallOption } from './post-blocks-v1.types';
import type { PostBoutContext, PostQuote } from './post-bout-context.types';
import type {
  AvatarRenderCache,
  FileNsfwMetadata,
  FileRenderCache,
} from './render-cache.types';
import type { ToSafeJson } from './serialize.types';

// * Avatar
export type SafeAvatar = ToSafeJson<Avatar & FileNsfwMetadata>;
export type AvatarOnlyCache = FileNsfwMetadata & {
  id?: string;
  fileId?: string;
  renderCache: AvatarRenderCache | null;
};

// * File
export type FileOnlyCache = FileNsfwMetadata & {
  id?: string;
  renderCache: FileRenderCache | null;
};

// * User
export type UserPreview = {
  id: string;
  kind: UserKind;
  displayName: string;
  handle: string;
  bio: string | null;
  currentAvatar: AvatarOnlyCache | null;
};

export type UserSearchItem = Pick<
  UserPreview,
  'id' | 'displayName' | 'handle' | 'currentAvatar'
>;

export type UserSessionData = {
  id: string;
  kind: UserKind;
  role: UserRole;
  email: string;
  displayName: string;
  handle: string;
  bio: string | null;
  currentAvatar: AvatarOnlyCache | null;
};

export type AuthorPreview = {
  id: string;
  kind: UserKind;
  displayName: string;
  handle: string;
  bio: string | null;
  currentAvatar: AvatarOnlyCache | null;
  postCount: number;
};

export type UserAccountPreview = {
  id: string;
  caip: string;
  address: string;
  kind: UserAccountKind;
  isPrimary: boolean;
  label: string | null;
  walletProvider?: string | null;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// * 다국어 객체 타입
export type I18n = {
  [languageCode: string]: string;
};

// * Post
export type PostCurationPoolSummary = ToSafeJson<
  Pick<
    PostCurationPool,
    | 'id'
    | 'status'
    | 'contractVersion'
    | 'registeredAt'
    | 'totalPrincipalAtomic'
    | 'totalWeightAtomic'
    | 'activeStakerCount'
    | 'curatorAccruedAtomic'
    | 'curatorClaimedAtomic'
    | 'lastStakedAt'
  >
>;

export type SafePost = ToSafeJson<
  Post & {
    publicIndexable?: boolean;
    curationSummary?: {
      participantCount: number;
      supportParticipantCount?: number;
      revenueParticipantCount?: number;
      scoreBP?: number;
      supportScoreBP?: number;
      revenueScoreBP?: number;
    };
    author: UserPreview;
    channel: ChannelPreview | null;
    thumbnailFile: FileOnlyCache | null;
    document: PostDocument;
    reactions: PostReactionOnlyKind[];
    reactionSummary?: ReactionSummary;
    boutContext?: PostBoutContext | null;
    quote?: PostQuote | null;
    connectedPostCount?: number;
    bookmarks?: PostBookmarkOnlyUserId[];
    paywalls: SafePaywall[];
    curationPool: PostCurationPoolSummary | null;
  }
>;

export type PostReactionOnlyKind = {
  userId: string;
  kind: ReactionKind;
};

export type PostBookmarkOnlyUserId = {
  userId: string;
};

export type PostPreview = {
  id: string;
  author: UserPreview | null;
  channel: ChannelPreview | null;
  title: string | null;
  previewText: string | null;
  thumbnailFile: FileOnlyCache | null;
  categories: string[];
  tags: string[];
  relatedAssets: string[];
  commentCount: number;
  reactionCount: number;
  publishedAt: string | null;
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

export type CommentPreview = {
  id: string;
  author: UserPreview | null;
  content: string;
  contentI18n: any;
  status: CommentStatus;
  reactionCount: number;
  replyCount: number;
  createdAt: string;
  updatedAt: string;
};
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
  lang: string;
  i18n: any;
  status: string;
  visibility: string;
  currentAvatar: AvatarOnlyCache | null;
};

export type JoinedChannelPreview = ChannelPreview & {
  channelMemberId: string | null;
  sortOrder: number | null;
};

export type ChannelData = {
  id: string;
  slug: string;
  name: string;
  shortDescription: string | null;
  description: string | null;
  kind: string;
  status: string;
  visibility: string;
  joinPolicy: string;
  postingPolicy: string;
  commentPolicy: string;
  topic: string;
  categories: string[];
  tags: string[];
  lang: string;
  i18n: any;
  currentAvatar: AvatarOnlyCache | null;
  coverFile: FileOnlyCache | null;
  memberCount: number;
  postCount: number;
  trendingScore: number | null;
  trendingCalculatedAt: string | null;
  trendingVersion: number | null;
  lastPostedAt: string | null;
  createdAt: string;
  recentPostCount: number;
  members?: ChannelMemberPreview[];
};

export type ChannelMemberPreview = {
  role: string;
  status: string;
  joinedAt: string | null;
};

export type ChannelMemberData = {
  id: string;
  channelId: string;
  userId: string;
  role: ChannelMemberRole;
  status: ChannelMemberStatus;
  joinedAt: string | null;
  createdAt: string;
};

export type ChannelMemberDetails = {
  id: string;
  channel: ChannelPreview;
  user: UserPreview;
  role: ChannelMemberRole;
  status: ChannelMemberStatus;
  invitedBy: UserPreview | null;
  reviewedBy: UserPreview | null;
  joinedAt: string | null;
  reviewedAt: string | null;
  leftAt: string | null;
  bannedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ChannelEventPreview = {
  id: string;
  channel: ChannelPreview;
  type: ChannelEventType;
  actorUser: UserPreview | null;
  request: ChannelRequestPreview | null;
  createdAt: string;
};

export type ChannelRequestPreview = {
  id: string;
  channel: ChannelPreview;
  requester: UserPreview;
  type: ChannelRequestType;
  status: ChannelRequestStatus;
  reviewedBy: UserPreview | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

// * Notification
export type NotificationData = {
  id: string;
  recipient: UserPreview;
  actorUser: UserPreview | null;
  kind: NotificationKind;
  status: NotificationStatus;
  title: string | null;
  preview: string | null;
  content: string | null;
  structure: any | null;
  templateKey: NotificationTemplateKey | null;
  templateData: any | null;
  i18n: any | null;
  imageUrl: string | null;
  url: string | null;
  comment: CommentPreview | null;
  post: PostPreview | null;
  channelEvent: ChannelEventPreview | null;
  channel: ChannelPreview | null;
  channelRequest: ChannelRequestPreview | null;
  bundleKey: string | null;
  bundleCount: number;
  bundleVersion: number;
  readVersion: number;
  bundleWindowEndsAt: string | null;
  lastActivityAt: string;
  lastBundledAt: string | null;
  readAt: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SafeNotification = ToSafeJson<NotificationData>;
