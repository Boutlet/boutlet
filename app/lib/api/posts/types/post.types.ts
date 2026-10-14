import type {
  LinkPreviewStatus,
  PostAccessMode,
  PostPaywallScope,
  PostType,
  UserFileAttachmentRole,
  UserFileKind,
  UserFileStatus,
} from '@prisma/client';

import type { ChannelPreview, SafePost, UserPreview } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  RenderCodeHtmlsById,
  RenderFile,
  RenderFileNsfwMetadata,
} from '~/components/domain/post/renderer/types/post-renderer-resources.types';

export type DraftBundleFile = RenderFileNsfwMetadata & {
  id: string;
  mimeType: string | null;
  publicUrl: string | null;
  renderCache: unknown | null;
  width: number | null;
  height: number | null;
  blurhash: string | null;
  dominantColorHex: string | null;
  status: UserFileStatus | null;
  durationMs: number | null;
  kind: UserFileKind | null;
};

export type SignedFile = RenderFile;

export type DraftBundleLinkPreview = {
  id: string;
  url: string;
  normalizedUrl: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  favicon: string | null;
  status: LinkPreviewStatus;
  fetchedAt: string | null;
};

export type DraftBundleAttachment = {
  id: string;
  fileId: string;
  blockId: string | null;
  role: UserFileAttachmentRole;
  sortOrder: number;
};

export type DraftBundlePaywallOption = {
  id: string;
  paywallId: string;
  label: string | null;
  network: string;
  caip: string;
  chainId: number | null;
  tokenSymbol: string;
  tokenAddress: string | null;
  tokenDecimals: number;
  priceDisplay: string;
  priceAtomic: string;
  payTo: string;
  router?: string | null;
  beneficiary?: string | null;
  settlementMethod: string | null;
  isActive: boolean;
  isDefault: boolean;
};

export type BundlePaywallAccess = {
  userId: string;
  grantType: string;
  isActive: boolean;
  expiresAt: string | null;
  revokedAt: string | null;
  purchase: {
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
  } | null;
};

export type DraftBundlePaywall = {
  id: string;
  postId: string;
  key: string;
  scope: PostPaywallScope;
  title: string | null;
  description: string | null;
  preview: PostPaywallPreview | null;
  thumbnailFileId: string | null;
  structure: PostDocumentV1 | null;
  /** Optional for older responses; rich payloads are validated against each source block. */
  i18nByBlockId?: unknown;
  markdown: string | null;
  contentHash: string | null;
  limitedSaleEnabled: boolean;
  maxSupply: number | null;
  saleEndsAt: string | null;
  reserveSeconds: number | null;
  freeUnlockEnabled: boolean;
  freeUnlockDelaySec: number | null;
  freeUnlockAt: string | null;
  status: string;
  blockCount: number | null;
  purchaseCount: number;
  lastPurchasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  options: DraftBundlePaywallOption[];
  accesses?: BundlePaywallAccess[];
};

export type PostPaywallPreviewItem =
  | {
      type: 'image';
      fileId: string;
      width: number | null;
      height: number | null;
      blurhash: string | null;
      dominantColorHex: string | null;
    }
  | {
      type: 'text';
      blockType: 'paragraph' | 'heading' | 'quote';
      textLength: number;
      level?: 1 | 2 | 3 | 4 | 5 | 6;
    }
  | {
      type: 'list';
      itemCount: number;
    }
  | {
      type: 'code';
      textLength: number;
    }
  | {
      type: 'table';
    }
  | {
      type: 'video';
      fileId: string;
      width: number | null;
      height: number | null;
      blurhash: string | null;
      dominantColorHex: string | null;
    }
  | {
      type: 'html';
    }
  | {
      type: 'embed';
    };

export type PostPaywallPreview = {
  version: 1;
  totalTextLength: number;
  items: PostPaywallPreviewItem[];
};

export type LockedPaywallOption = {
  id: string;
  paywallId: string;
  label: string | null;
  network: string;
  caip: string;
  chainId: number | null;
  tokenSymbol: string;
  tokenAddress: string | null;
  tokenDecimals: number;
  priceDisplay: string;
  priceAtomic: string;
  payTo: string;
  router?: string | null;
  beneficiary?: string | null;
  settlementMethod: string | null;
  isActive: boolean;
  isDefault: boolean;
};

export type LockedPaywall = {
  id: string;
  postId: string;
  key: string;
  scope: PostPaywallScope;
  title: string | null;
  description: string | null;
  preview: PostPaywallPreview | null;
  thumbnailFileId: string | null;
  limitedSaleEnabled: boolean;
  maxSupply: number | null;
  saleEndsAt: string | null;
  reserveSeconds: number | null;
  freeUnlockEnabled: boolean;
  freeUnlockDelaySec: number | null;
  freeUnlockAt: string | null;
  blockCount: number | null;
  purchaseCount: number;
  lastPurchasedAt: string | null;
  options: LockedPaywallOption[];
};

export type DraftBundleDraft = {
  id: string;
  title: string | null;
  type: PostType;
  accessMode: PostAccessMode;
  settlementNetwork: string | null;
  settlementCaip: string | null;
  settlementChainId: number | null;
  author: UserPreview | null;
  channel: ChannelPreview | null;
  updatedAt: string;
  document: {
    structure: PostDocumentV1 | null;
    markdown: string | null;
  } | null;
};

export type DraftBundleResult = {
  draft: DraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
  attachments: DraftBundleAttachment[];
};

export type UpsertPostContentResult = {
  post: SafePost;
  draft: DraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
  attachments: DraftBundleAttachment[];
};

export type DeletePostResult = {
  postId: string;
  status: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedBy: string | null;
  wasPublished: boolean;
};

export type PublishPostResult = {
  post: SafePost | null;
  filesById: Record<string, SignedFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
};

export type FindPostResult = {
  post: SafePost | null;
  filesById: Record<string, SignedFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsById?: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
  lockedPaywallsByKey?: Record<string, LockedPaywall>;
};

export type PostsListResult = {
  totalCount?: number;
  cursor: string | null;
  items: SafePost[];
  filesById: Record<string, SignedFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsByPostId: Record<string, RenderCodeHtmlsById>;
  paywallsByPostId: Record<string, Record<string, DraftBundlePaywall>>;
  lockedPaywallsByPostId: Record<string, Record<string, LockedPaywall>>;
};

/** postDraftSaveSchema body */
export type SavePostDraftInput = {
  postId?: string;
  channelId?: string;
  title?: string;
  accessMode?: 'FREE' | 'PREMIUM';
  premiumPaywall?: {
    title?: string;
    description?: string;
    thumbnailFileId?: string;
    freeUnlockEnabled?: boolean;
    freeUnlockDelaySec?: number;
    options: Array<{
      id: string;
      optionLabel?: string;
      network: string;
      token: string;
      price: string;
      isDefault?: 'true' | 'false';
    }>;
  };
  editorDocument?: Array<Record<string, unknown>>;
  markdown?: string;
  categories?: string[];
  tags?: string[];
  relatedAssets?: string[];
};

/** postPublishSchema params + querystring */
export type PublishPostInput = {
  postId: string;
  channelId?: string;
};

/** postsListSchema querystring */
export type PostsListArgs = {
  connectedToPostId?: string;
  connectedPostType?: 'all' | 'mission' | 'signal' | 'quote';
  excludeBlockedUsers?: boolean;
  authorId?: string;
  channelId?: string;
  channelSlug?: string;
  channelSlugs?: string[];
  bannedChannelSlugs?: string[];
  onlyArticleChannelSlugs?: string[];
  relatedAssets?: string[];
  onlyBookmarked?: boolean;
  onlyPinned?: boolean;
  pinScope?: 'user' | 'channel';
  keyword?: string;
  orderBy?:
    | 'desc'
    | 'asc'
    | 'latest-bookmark'
    | 'reaction-comment-desc'
    | 'weekly-engagement-desc'
    | 'three-day-engagement-desc';
  limit?: number;
  cursor?: string | null;
};

/** Authorized edit-data endpoint; it intentionally does not return a public SafePost. */
export type PostEditDataResult = Pick<
  DraftBundleResult,
  'filesById' | 'linkPreviewsById' | 'paywallsByKey' | 'attachments'
> & {
  post:
    | (Pick<
        DraftBundleDraft,
        'id' | 'title' | 'accessMode' | 'channel' | 'updatedAt' | 'document'
      > & {
        authorId: string;
        // Older edit-data responses omit the classification. Do not guess it locally.
        type?: PostType;
        lastEditedAt: string | null;
        publishedAt: string | null;
      })
    | null;
};
