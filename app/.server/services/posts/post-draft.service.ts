import { PostStatus, type Prisma, UserFileAttachmentTargetType } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { sanitizeNsfwPayload } from '~/.server/services/files/nsfw-response.service';
import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { normalizePostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import type {
  DraftBundleDraft,
  DraftBundleFile,
  DraftBundleLinkPreview,
  DraftBundlePaywall,
  DraftBundleResult,
} from '~/lib/api/posts/types/post.types';

import { atomicAmountToString } from './utils/atomic-amount-to-string';
import { buildCodeHtmlsById, parsePostDocumentStructure } from './utils/build-code-htmls';
import { buildLinkPreviewsById } from './utils/build-link-previews-by-id';
import { collectFileIdsFromStructure } from './utils/collect-file-ids';
import { collectLinkPreviewIdsFromStructure } from './utils/collect-link-preview-ids';
import { postPaywallOptionSelect } from './utils/post-paywall-select';

export type LatestDraftBundleResult = DraftBundleResult;

export const findLatestPostDraft = async (
  authorId: string,
  theme: 'light' | 'dark' = 'dark',
  channelId?: string | null,
  draftId?: string,
): Promise<LatestDraftBundleResult> => {
  const query = {
    where: {
      authorId,
      ...(draftId && { id: draftId }),
      ...(channelId !== undefined && { channelId }),
      status: PostStatus.DRAFT,
      boutRoot: { is: null },
      mission: { is: null },
      composeDraftSlot: { is: null },
      quoteDraftSlot: { is: null },
      deletedAt: null,
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      title: true,
      type: true,
      accessMode: true,
      settlementNetwork: true,
      settlementCaip: true,
      settlementChainId: true,
      updatedAt: true,
      document: {
        select: {
          structure: true,
          markdown: true,
        },
      },
      author: {
        select: {
          id: true,
          kind: true,
          displayName: true,
          handle: true,
          currentAvatar: {
            select: { fileId: true, renderCache: true },
          },
        },
      },
      channel: {
        select: {
          id: true,
          slug: true,
          name: true,
          lang: true,
          i18n: true,
          status: true,
          visibility: true,
          currentAvatar: {
            select: {
              fileId: true,
              renderCache: true,
            },
          },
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
          scope: true,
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
          freeUnlockEnabled: true,
          freeUnlockDelaySec: true,
          freeUnlockAt: true,
          status: true,
          blockCount: true,
          purchaseCount: true,
          lastPurchasedAt: true,
          createdAt: true,
          updatedAt: true,
          accesses: {
            where: {
              userId: authorId,
            },
            select: {
              userId: true,
              grantType: true,
              isActive: true,
              expiresAt: true,
              revokedAt: true,
              purchase: {
                select: {
                  optionId: true,
                  network: true,
                  caip: true,
                  chainId: true,
                  tokenSymbol: true,
                  tokenAddress: true,
                  tokenDecimals: true,
                  priceDisplay: true,
                  priceAtomic: true,
                  payTo: true,
                  txHash: true,
                  createdAt: true,
                },
              },
            },
          },
          options: {
            orderBy: [{ createdAt: 'asc' }],
            select: postPaywallOptionSelect,
          },
        },
      },
    },
  } satisfies Prisma.PostFindFirstArgs;
  const findDraft = async (
    where: Prisma.PostWhereInput,
  ): Promise<Prisma.PostGetPayload<{ select: typeof query.select }> | null> => {
    try {
      return await prisma.post.findFirst({ ...query, where });
    } catch (cause) {
      const error = cause as { code?: unknown; meta?: { table?: unknown } };
      const table = String(error?.meta?.table ?? '').replace(/["`]/g, '');
      const field = /^(?:public\.)?compose_draft_slots$/.test(table)
        ? 'composeDraftSlot'
        : /^(?:public\.)?quote_draft_slots$/.test(table)
          ? 'quoteDraftSlot'
          : null;
      if (error?.code !== 'P2021' || !field || !(field in where)) throw cause;
      const next = { ...where };
      delete next[field];
      return findDraft(next);
    }
  };
  const draft = await findDraft(query.where);

  if (!draft) {
    return {
      draft: null,
      filesById: {},
      linkPreviewsById: {},
      codeHtmlsById: {},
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

  const mainStructure = draft.document?.structure as PostDocumentV1 | null;
  for (const fileId of collectFileIdsFromStructure(mainStructure)) {
    fileIds.add(fileId);
  }
  for (const linkPreviewId of collectLinkPreviewIdsFromStructure(mainStructure)) {
    linkPreviewIds.add(linkPreviewId);
  }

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

  const files = fileIds.size
    ? await prisma.userFile.findMany({
        where: {
          id: { in: [...fileIds] },
          deletedAt: null,
        },
        select: {
          id: true,
          mimeType: true,
          nsfwStatus: true,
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

  const filesById: Record<string, DraftBundleFile> = Object.fromEntries(
    files.map((file) => [
      file.id,
      {
        id: file.id,
        mimeType: file.mimeType,
        nsfwStatus: file.nsfwStatus,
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

  const linkPreviewsById: Record<string, DraftBundleLinkPreview> =
    buildLinkPreviewsById(linkPreviews);

  const codeHtmlsById: DraftBundleResult['codeHtmlsById'] = {};
  if (mainStructure?.blocks?.length) {
    Object.assign(
      codeHtmlsById,
      await buildCodeHtmlsById(parsePostDocumentStructure(mainStructure), theme),
    );
  }
  const paywallStructures = draft.paywalls
    .map((paywall) => paywall.structure as PostDocumentV1 | null)
    .filter((structure): structure is PostDocumentV1 => structure != null);
  for (const structure of paywallStructures) {
    Object.assign(
      codeHtmlsById,
      await buildCodeHtmlsById(parsePostDocumentStructure(structure), theme),
    );
  }

  const paywallsByKey: Record<string, DraftBundlePaywall> = Object.fromEntries(
    draft.paywalls.map((paywall) => [
      paywall.key,
      {
        id: paywall.id,
        postId: paywall.postId,
        key: paywall.key,
        scope: (paywall.scope === 'POST' ? 'POST' : 'BLOCK') as 'BLOCK' | 'POST',
        title: paywall.title,
        description: paywall.description,
        preview: normalizePostPaywallPreview(paywall.preview),
        thumbnailFileId: paywall.thumbnailFileId ?? null,
        structure: (paywall.structure as PostDocumentV1 | null) ?? null,
        markdown: paywall.markdown ?? null,
        contentHash: paywall.contentHash ?? null,
        limitedSaleEnabled: paywall.limitedSaleEnabled,
        maxSupply: paywall.maxSupply,
        saleEndsAt: paywall.saleEndsAt ? paywall.saleEndsAt.toISOString() : null,
        reserveSeconds: paywall.reserveSeconds,
        freeUnlockEnabled: paywall.freeUnlockEnabled,
        freeUnlockDelaySec: paywall.freeUnlockDelaySec,
        freeUnlockAt: paywall.freeUnlockAt ? paywall.freeUnlockAt.toISOString() : null,
        status: paywall.status,
        blockCount: paywall.blockCount,
        purchaseCount: paywall.purchaseCount,
        lastPurchasedAt: paywall.lastPurchasedAt
          ? paywall.lastPurchasedAt.toISOString()
          : null,
        createdAt: paywall.createdAt.toISOString(),
        updatedAt: paywall.updatedAt.toISOString(),
        options: paywall.options
          .filter((option) => option.isActive)
          .map((option) => ({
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
            priceAtomic: atomicAmountToString(option.priceAtomic),
            payTo: option.payTo,
            router: option.router ?? null,
            beneficiary: option.beneficiary ?? null,
            settlementMethod: option.settlementMethod,
            routerVersion: option.routerVersion,
            isActive: option.isActive,
            isDefault: option.isDefault,
          })),
        accesses:
          paywall.accesses?.map((access) => ({
            userId: access.userId,
            grantType: access.grantType,
            isActive: access.isActive,
            expiresAt: access.expiresAt ? access.expiresAt.toISOString() : null,
            revokedAt: access.revokedAt ? access.revokedAt.toISOString() : null,
            purchase: access.purchase
              ? {
                  optionId: access.purchase.optionId,
                  network: access.purchase.network,
                  caip: access.purchase.caip,
                  chainId: access.purchase.chainId,
                  tokenSymbol: access.purchase.tokenSymbol,
                  tokenAddress: access.purchase.tokenAddress,
                  tokenDecimals: access.purchase.tokenDecimals,
                  priceDisplay: access.purchase.priceDisplay,
                  priceAtomic: atomicAmountToString(access.purchase.priceAtomic),
                  payTo: access.purchase.payTo,
                  txHash: access.purchase.txHash,
                  createdAt: access.purchase.createdAt.toISOString(),
                }
              : null,
          })) ?? [],
      },
    ]),
  );

  const draftBundle: DraftBundleDraft = {
    id: draft.id,
    title: draft.title,
    type: draft.type,
    accessMode: draft.accessMode,
    settlementNetwork: draft.settlementNetwork,
    settlementCaip: draft.settlementCaip,
    settlementChainId: draft.settlementChainId,
    author: draft.author as unknown as DraftBundleDraft['author'],
    channel: draft.channel as unknown as DraftBundleDraft['channel'],
    updatedAt: draft.updatedAt.toISOString(),
    document: draft.document
      ? {
          structure: draft.document.structure as PostDocumentV1 | null,
          markdown: draft.document.markdown,
        }
      : null,
  };

  return sanitizeNsfwPayload({
    draft: draftBundle,
    filesById,
    linkPreviewsById,
    codeHtmlsById,
    paywallsByKey,
    attachments: attachments.map((attachment) => ({
      id: attachment.id,
      fileId: attachment.fileId,
      blockId: attachment.blockId,
      role: attachment.role,
      sortOrder: attachment.sortOrder,
    })),
  });
};
