import { PostStatus, UserFileAttachmentTargetType } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { collectFileIdsFromStructure } from '~/.server/services/posts/utils/collect-file-ids';
import type { ChannelPreview } from '~/common/types/data.types';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import type {
  DraftBundleAttachment,
  DraftBundleFile,
  DraftBundleLinkPreview,
  DraftBundlePaywall,
  PostPaywallPreview,
} from '~/lib/api/posts/types/post.types';

import { channelPreviewSelect } from '../channels/channels.service';
import { buildLinkPreviewsById } from './utils/build-link-previews-by-id';
import { collectLinkPreviewIdsFromStructure } from './utils/collect-link-preview-ids';

type LatestDraftBundleDraft = {
  id: string;
  channel: ChannelPreview | null;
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
  linkPreviewsById: Record<string, DraftBundleLinkPreview>;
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
      channel: {
        select: channelPreviewSelect,
      },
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
          thumbnailFileId: true,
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
      linkPreviewsById: {},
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

  const fileIds = new Set<string>();
  const linkPreviewIds = new Set<string>();

  // 포스트 본문 구조체에서 파일 ID 수집
  const mainStructure = draft.document?.structure as PostDocumentV1 | null;
  for (const fileId of collectFileIdsFromStructure(mainStructure)) {
    fileIds.add(fileId);
  }
  for (const linkPreviewId of collectLinkPreviewIdsFromStructure(mainStructure)) {
    linkPreviewIds.add(linkPreviewId);
  }

  // paywall 구조체 및 썸네일에 포함된 파일 ID도 수집
  for (const paywall of draft.paywalls) {
    const structure = paywall.structure as PostDocumentV1 | null;
    for (const fileId of collectFileIdsFromStructure(structure)) {
      fileIds.add(fileId);
    }
    for (const linkPreviewId of collectLinkPreviewIdsFromStructure(structure)) {
      linkPreviewIds.add(linkPreviewId);
    }
    if (paywall.thumbnailFileId) {
      fileIds.add(paywall.thumbnailFileId);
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
            durationMs: true,
            kind: true,
          },
        })
      : [];

  const linkPreviews = linkPreviewIds.size
    ? await prisma.linkPreview.findMany({
        where: {
          id: { in: [...linkPreviewIds] },
        },
        select: {
          id: true,
          url: true,
          normalizedUrl: true,
          title: true,
          description: true,
          imageUrl: true,
          siteName: true,
          faviconUrl: true,
          status: true,
          fetchedAt: true,
        },
      })
    : [];

  const linkPreviewsById = buildLinkPreviewsById(linkPreviews);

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
        durationMs: file.durationMs,
        kind: file.kind,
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
        thumbnailFileId: paywall.thumbnailFileId ?? null,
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
    draft: draft as any,
    filesById,
    linkPreviewsById,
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
