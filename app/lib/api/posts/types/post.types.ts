import type { UserFileAttachmentRole } from '@prisma/client';

import type { SafePost } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type { RenderCodeHtmlsById } from '~/routes/layouts/components/post/renderer/types/post-renderer.types';

export type DraftBundleFile = {
  id: string;
  mimeType: string | null;
  publicUrl: string | null;
  renderCache: unknown | null;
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

export type DraftBundlePaywall = {
  id: string;
  postId: string;
  key: string;
  title: string | null;
  description: string | null;
  preview: unknown | null;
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
};

export type DraftBundleDraft = {
  id: string;
  title: string | null;
  updatedAt: string;
  document: {
    structure: PostDocumentV1 | null;
    markdown: string | null;
  } | null;
};

export type DraftBundleResult = {
  draft: DraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
  attachments: DraftBundleAttachment[];
};

export type UpsertPostContentResult = {
  post: any;
  draft: DraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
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
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
};

export type FindPostResult = {
  post: SafePost | null;
  filesById: Record<string, DraftBundleFile>;
  codeHtmlsById: RenderCodeHtmlsById;
  paywallsByKey: Record<string, DraftBundlePaywall>;
};
