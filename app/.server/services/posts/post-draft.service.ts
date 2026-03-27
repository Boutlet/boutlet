import { PostStatus, UserFileAttachmentTargetType } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { collectFileIdsFromStructure } from '~/.server/services/posts/utils/collect-file-ids';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  DraftBundleAttachment,
  DraftBundleFile,
  DraftBundlePaywall,
  PostPaywallPreview,
} from '~/lib/api/posts/types/post.types';

type LatestDraftBundleDraft = {
  id: string;
  title: string | null;
  updatedAt: Date;
  document: {
    structure: any | null;
    markdown: string | null;
  } | null;
};

export type LatestDraftBundleResult = {
  draft: LatestDraftBundleDraft | null;
  filesById: Record<string, DraftBundleFile>;
  paywallsByKey: Record<string, DraftBundlePaywall>;
  attachments: DraftBundleAttachment[];
};

export const findLatestPostDraft = async (
  authorId: string,
): Promise<LatestDraftBundleResult> => {
  const draft = await prisma.post.findFirst({
    where: {
      authorId,
      status: PostStatus.DRAFT,
      deletedAt: null,
    },
    orderBy: {
      updatedAt: 'desc',
    },
    select: {
      id: true,
      title: true,
      updatedAt: true,
      contentText: true,
      previewText: true,
      thumbnailFileId: true,
      document: {
        select: {
          structure: true,
          markdown: true,
          updatedAt: true,
        },
      },
      paywalls: {
        where: {
          status: {
            not: 'DELETED',
          },
        },
        orderBy: [{ createdAt: 'asc' }],
        select: {
          id: true,
          postId: true,
          key: true,
          title: true,
          description: true,
          preview: true,
          structure: true,
          markdown: true,
          contentHash: true,
          limitedSaleEnabled: true,
          maxSupply: true,
          saleEndsAt: true,
          reserveSeconds: true,
          status: true,
          blockCount: true,
          purchaseCount: true,
          lastPurchasedAt: true,
          createdAt: true,
          updatedAt: true,
          options: {
            orderBy: [{ createdAt: 'asc' }],
            select: {
              id: true,
              paywallId: true,
              label: true,
              network: true,
              caip: true,
              chainId: true,
              tokenSymbol: true,
              tokenAddress: true,
              tokenDecimals: true,
              priceDisplay: true,
              priceAtomic: true,
              payTo: true,
              settlementMethod: true,
              isActive: true,
              isDefault: true,
            },
          },
        },
      },
    },
  });

  if (!draft) {
    return {
      draft: null,
      filesById: {},
      paywallsByKey: {},
      attachments: [],
    };
  }

  const attachments = await prisma.userFileAttachment.findMany({
    where: {
      targetType: UserFileAttachmentTargetType.POST,
      targetId: draft.id,
      isActive: true,
    },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      fileId: true,
      blockId: true,
      role: true,
      sortOrder: true,
    },
  });

  const mainStructure = draft.document?.structure as PostDocumentV1 | null;
  const paywallStructures = draft.paywalls.map(
    (paywall) => paywall.structure as PostDocumentV1,
  );

  const fileIds = new Set<string>();

  for (const fileId of collectFileIdsFromStructure(mainStructure)) {
    fileIds.add(fileId);
  }

  for (const structure of paywallStructures) {
    for (const fileId of collectFileIdsFromStructure(structure)) {
      fileIds.add(fileId);
    }
  }

  const files =
    fileIds.size > 0
      ? await prisma.userFile.findMany({
          where: {
            id: {
              in: [...fileIds],
            },
            deletedAt: null,
          },
          select: {
            id: true,
            mimeType: true,
            publicUrl: true,
            renderCache: true,
            width: true,
            height: true,
            blurhash: true,
            dominantColorHex: true,
            status: true,
          },
        })
      : [];

  const filesById: Record<string, DraftBundleFile> = Object.fromEntries(
    files.map((file) => [
      file.id,
      {
        id: file.id,
        mimeType: file.mimeType,
        publicUrl: file.publicUrl,
        renderCache: file.renderCache,
        width: file.width,
        height: file.height,
        blurhash: file.blurhash,
        dominantColorHex: file.dominantColorHex,
        status: file.status,
      },
    ]),
  );

  const paywallsByKey: Record<string, DraftBundlePaywall> = Object.fromEntries(
    draft.paywalls.map((paywall) => [
      paywall.key,
      {
        id: paywall.id,
        postId: paywall.postId,
        key: paywall.key,
        title: paywall.title,
        description: paywall.description,
        preview: paywall.preview as PostPaywallPreview | null,
        structure: paywall.structure as PostDocumentV1,
        markdown: paywall.markdown,
        contentHash: paywall.contentHash,
        limitedSaleEnabled: paywall.limitedSaleEnabled,
        maxSupply: paywall.maxSupply,
        saleEndsAt: paywall.saleEndsAt ? paywall.saleEndsAt.toISOString() : null,
        reserveSeconds: paywall.reserveSeconds,
        status: paywall.status,
        blockCount: paywall.blockCount,
        purchaseCount: paywall.purchaseCount,
        lastPurchasedAt: paywall.lastPurchasedAt
          ? paywall.lastPurchasedAt.toISOString()
          : null,
        createdAt: paywall.createdAt.toISOString(),
        updatedAt: paywall.updatedAt.toISOString(),
        options: paywall.options.map((option) => ({
          id: option.id,
          paywallId: option.paywallId,
          label: option.label,
          network: option.network,
          caip: option.caip,
          chainId: option.chainId,
          tokenSymbol: option.tokenSymbol,
          tokenAddress: option.tokenAddress,
          tokenDecimals: option.tokenDecimals,
          priceDisplay: option.priceDisplay,
          priceAtomic: option.priceAtomic.toString(),
          payTo: option.payTo,
          settlementMethod: option.settlementMethod,
          isActive: option.isActive,
          isDefault: option.isDefault,
        })),
      },
    ]),
  );

  return {
    draft,
    filesById,
    paywallsByKey,
    attachments: attachments.map((attachment) => ({
      id: attachment.id,
      fileId: attachment.fileId,
      blockId: attachment.blockId,
      role: attachment.role,
      sortOrder: attachment.sortOrder,
    })),
  };
};
