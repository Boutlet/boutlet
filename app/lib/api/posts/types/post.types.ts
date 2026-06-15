import type {
  LinkPreviewStatus,
  UserFileAttachmentRole,
  UserFileKind,
  UserFileStatus,
} from '@prisma/client';

import type { ChannelPreview, SafePost, UserPreview } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { RenderCodeHtmlsById } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

export type DraftBundleFile = {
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
  title: string | null;
  description: string | null;
  preview: PostPaywallPreview | null;
  thumbnailFileId: string | null;
  structure: PostDocumentV1;
  markdown: string;
  contentHash: string;
  limitedSaleEnabled: boolean;
  maxSupply: number | null;
  saleEndsAt: string | null;
  reserveSeconds: number | null;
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
  settlementMethod: string | null;
  isActive: boolean;
  isDefault: boolean;
};

export type LockedPaywall = {
  id: string;
  postId: string;
  key: string;
  title: string | null;
  description: string | null;
  preview: PostPaywallPreview | null;
  thumbnailFileId: string | null;
  limitedSaleEnabled: boolean;
  maxSupply: number | null;
  saleEndsAt: string | null;
  reserveSeconds: number | null;
  blockCount: number | null;
  purchaseCount: number;
  lastPurchasedAt: string | null;
  options: LockedPaywallOption[];
};

export type DraftBundleDraft = {
  id: string;
  title: string | null;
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
};

export type PublishPostResult = {
  post: SafePost | null;
  filesById: Record<string, DraftBundleFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
};

export type FindPostResult = {
  post: SafePost | null;
  filesById: Record<string, DraftBundleFile>;
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
};
