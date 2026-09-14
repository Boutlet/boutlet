import type { Prisma } from '@prisma/client';

export const postCurationPoolSummarySelect = {
  id: true,
  status: true,
  contractVersion: true,
  registeredAt: true,
  totalPrincipalAtomic: true,
  totalWeightAtomic: true,
  activeStakerCount: true,
  curatorAccruedAtomic: true,
  curatorClaimedAtomic: true,
  lastStakedAt: true,
} as const satisfies Prisma.PostCurationPoolSelect;

/**
 * Public post responses use an allowlist so internal content, moderation, view,
 * and ranking fields are not exposed when the Post model gains new fields.
 */
export const publicPostScalarSelect = {
  id: true,
  authorId: true,
  updaterId: true,
  channelId: true,
  type: true,
  status: true,
  accessMode: true,
  visibility: true,
  lang: true,
  langDetails: true,
  i18n: true,
  settlementNetwork: true,
  settlementCaip: true,
  settlementChainId: true,
  title: true,
  previewText: true,
  thumbnailFileId: true,
  originalPostId: true,
  categories: true,
  tags: true,
  relatedAssets: true,
  reactionCount: true,
  bookmarkCount: true,
  repostCount: true,
  commentCount: true,
  viewCount: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
  lastEditedAt: true,
  lastLocalizedAt: true,
  deletedAt: true,
  deletedBy: true,
} as const satisfies Prisma.PostSelect;
