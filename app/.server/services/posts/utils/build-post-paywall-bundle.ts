import { Prisma, type PrismaClient } from '@prisma/client';

import type { PostDocumentV1 } from '~/common/types/post-blocks-v1.types';
import { sanitizePaywallBodyI18n } from '~/common/utils/paywall-body-localization';
import {
  type PaywallPublicI18n,
  projectPaywallPublicI18n,
} from '~/common/utils/paywall-public-i18n';
import { normalizePostPaywallPreview } from '~/common/utils/paywall-structure-preview';
import type {
  DraftBundlePaywall,
  LockedPaywall,
  LockedPaywallOption,
} from '~/lib/api/posts/types/post.types';
import type { PaywallInventory } from '~/lib/posts/paywall-inventory';

import { atomicAmountToString } from './atomic-amount-to-string';
import { collectFileIdsFromStructure } from './collect-file-ids';
import { isPaywallContentAccessible } from './paywall-free-unlock';

type PostWithPaywalls = {
  id: string;
  lang?: string | null;
  authorId?: string | null;
  thumbnailFileId?: string | null;
  document?: {
    structure?: unknown | null;
  } | null;
  paywalls?: Array<{
    id: string;
    postId: string;
    key: string;
    scope?: string;
    title: string | null;
    description: string | null;
    extra?: unknown;
    post?: { lang?: string | null };
    publicI18n?: PaywallPublicI18n;
    preview: unknown | null;
    thumbnailFileId?: string | null;
    structure: unknown | null;
    i18nByBlockId?: unknown | null;
    markdown: string | null;
    contentHash: string | null;
    limitedSaleEnabled: boolean;
    maxSupply: number | null;
    saleEndsAt: Date | null;
    reserveSeconds: number | null;
    freeUnlockEnabled?: boolean;
    freeUnlockDelaySec?: number | null;
    freeUnlockAt?: Date | null;
    status: string;
    blockCount: number | null;
    purchaseCount: number;
    lastPurchasedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    options: Array<{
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
      priceAtomic: bigint | { toFixed(decimalPlaces: number): string };
      payTo: string;
      router?: string | null;
      beneficiary?: string | null;
      settlementMethod: string | null;
      routerVersion?: number;
      isActive: boolean;
      isDefault: boolean;
    }>;
    accesses?: Array<{
      userId: string;
      grantType: string;
      isActive: boolean;
      expiresAt: Date | null;
      revokedAt: Date | null;
      purchase: {
        optionId: string;
        network: string;
        caip: string;
        chainId: number | null;
        tokenSymbol: string;
        tokenAddress: string | null;
        tokenDecimals: number;
        priceDisplay: string;
        priceAtomic: bigint | { toFixed(decimalPlaces: number): string };
        payTo: string;
        txHash: string | null;
        createdAt: Date;
      };
    }>;
  }>;
};

function isPaywallAccessible(params: {
  postAuthorId?: string | null;
  paywall: NonNullable<PostWithPaywalls['paywalls']>[number];
  userId?: string;
  now?: Date;
}) {
  return isPaywallContentAccessible({
    postAuthorId: params.postAuthorId,
    paywall: params.paywall,
    userId: params.userId,
    now: params.now,
  });
}

export function filterAccessiblePaywallsForPost(
  post: PostWithPaywalls | null | undefined,
  userId?: string,
): PostWithPaywalls | null {
  if (!post) return null;

  const filteredPaywalls = (post.paywalls ?? [])
    .filter((paywall) =>
      isPaywallAccessible({ postAuthorId: post.authorId, paywall, userId }),
    )
    .map(({ extra, ...paywall }) => {
      const publicI18n = projectPaywallPublicI18n({ ...paywall, extra }, post.lang);
      return {
        ...paywall,
        i18nByBlockId: sanitizePaywallBodyI18n({
          ...paywall,
          sourceLanguage: post.lang,
        }),
        ...(publicI18n && { publicI18n }),
        preview: normalizePostPaywallPreview(paywall.preview),
      };
    });

  return {
    ...post,
    paywalls: filteredPaywalls,
  };
}

export function filterAccessiblePaywallsForPosts(
  posts: PostWithPaywalls[],
  userId?: string,
): PostWithPaywalls[] {
  return posts.map(
    (post) => filterAccessiblePaywallsForPost(post, userId) as PostWithPaywalls,
  );
}

function toDraftBundlePaywall(
  paywall: NonNullable<PostWithPaywalls['paywalls']>[number],
  sourceLanguage?: string | null,
): DraftBundlePaywall {
  return {
    id: paywall.id,
    postId: paywall.postId,
    key: paywall.key,
    scope: (paywall.scope === 'POST' ? 'POST' : 'BLOCK') as 'BLOCK' | 'POST',
    title: paywall.title,
    description: paywall.description,
    ...(paywall.publicI18n && { publicI18n: paywall.publicI18n }),
    preview: normalizePostPaywallPreview(paywall.preview),
    thumbnailFileId: paywall.thumbnailFileId ?? null,
    structure: (paywall.structure as PostDocumentV1 | null) ?? null,
    i18nByBlockId: sanitizePaywallBodyI18n({ ...paywall, sourceLanguage }),
    markdown: paywall.markdown ?? null,
    contentHash: paywall.contentHash ?? null,
    limitedSaleEnabled: paywall.limitedSaleEnabled,
    maxSupply: paywall.maxSupply,
    saleEndsAt: paywall.saleEndsAt ? paywall.saleEndsAt.toISOString() : null,
    reserveSeconds: paywall.reserveSeconds,
    freeUnlockEnabled: paywall.freeUnlockEnabled ?? false,
    freeUnlockDelaySec: paywall.freeUnlockDelaySec ?? null,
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
  };
}

function toLockedPaywallOption(
  option: NonNullable<PostWithPaywalls['paywalls']>[number]['options'][number],
): LockedPaywallOption {
  return {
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
  };
}

function toLockedPaywall(
  paywall: NonNullable<PostWithPaywalls['paywalls']>[number],
  sourceLanguage = paywall.post?.lang,
): LockedPaywall {
  const publicI18n = projectPaywallPublicI18n(paywall, sourceLanguage);
  return {
    id: paywall.id,
    postId: paywall.postId,
    key: paywall.key,
    scope: (paywall.scope === 'POST' ? 'POST' : 'BLOCK') as 'BLOCK' | 'POST',
    title: paywall.title,
    description: paywall.description,
    ...(publicI18n && { publicI18n }),
    preview: normalizePostPaywallPreview(paywall.preview),
    thumbnailFileId: paywall.thumbnailFileId ?? null,
    limitedSaleEnabled: paywall.limitedSaleEnabled,
    maxSupply: paywall.maxSupply,
    saleEndsAt: paywall.saleEndsAt ? paywall.saleEndsAt.toISOString() : null,
    reserveSeconds: paywall.reserveSeconds,
    freeUnlockEnabled: paywall.freeUnlockEnabled ?? false,
    freeUnlockDelaySec: paywall.freeUnlockDelaySec ?? null,
    freeUnlockAt: paywall.freeUnlockAt ? paywall.freeUnlockAt.toISOString() : null,
    blockCount: paywall.blockCount,
    purchaseCount: paywall.purchaseCount,
    lastPurchasedAt: paywall.lastPurchasedAt
      ? paywall.lastPurchasedAt.toISOString()
      : null,
    // The Server accepts new payments only through RevenueRouter V2.
    options: paywall.options
      .filter((option) => option.isActive && option.routerVersion === 2)
      .map(toLockedPaywallOption),
  };
}

export function buildPaywallsByKey(
  post: PostWithPaywalls | null | undefined,
): Record<string, DraftBundlePaywall> {
  if (!post?.paywalls?.length) return {};

  return Object.fromEntries(
    post.paywalls.map((paywall) => [
      paywall.key,
      toDraftBundlePaywall(paywall, post.lang),
    ]),
  );
}

export function buildPaywallsByPostId(
  posts: PostWithPaywalls[],
): Record<string, Record<string, DraftBundlePaywall>> {
  return Object.fromEntries(posts.map((post) => [post.id, buildPaywallsByKey(post)]));
}

export function buildLockedPaywallsByKey(params: {
  originalPost: PostWithPaywalls | null | undefined;
  accessiblePost: PostWithPaywalls | null | undefined;
}): Record<string, LockedPaywall> {
  const { originalPost, accessiblePost } = params;

  if (!originalPost?.paywalls?.length) return {};

  const accessibleKeys = new Set(
    (accessiblePost?.paywalls ?? []).map((paywall) => paywall.key),
  );

  const lockedPaywalls = originalPost.paywalls.filter(
    (paywall) => !accessibleKeys.has(paywall.key),
  );

  return Object.fromEntries(
    lockedPaywalls.map((paywall) => [
      paywall.key,
      toLockedPaywall(paywall, originalPost.lang),
    ]),
  );
}

export function buildLockedPaywallsByPostId(params: {
  originalPosts: PostWithPaywalls[];
  accessiblePosts: PostWithPaywalls[];
}): Record<string, Record<string, LockedPaywall>> {
  const { originalPosts, accessiblePosts } = params;

  const accessiblePostMap = new Map(accessiblePosts.map((post) => [post.id, post]));

  return Object.fromEntries(
    originalPosts.map((post) => [
      post.id,
      buildLockedPaywallsByKey({
        originalPost: post,
        accessiblePost: accessiblePostMap.get(post.id),
      }),
    ]),
  );
}

export async function buildLockedPaywallsByPostIdFromPaywalls(
  paywalls: Array<NonNullable<PostWithPaywalls['paywalls']>[number]>,
  reader?: Pick<PrismaClient, '$queryRaw'>,
): Promise<Record<string, Record<string, LockedPaywall>>> {
  const lockedPaywallsByPostId: Record<string, Record<string, LockedPaywall>> = {};
  const ids = paywalls
    .filter((paywall) => paywall.limitedSaleEnabled && paywall.maxSupply != null)
    .map((paywall) => paywall.id);
  const inventory = new Map<string, PaywallInventory>();
  if (reader && ids.length) {
    const rows = await reader.$queryRaw<(PaywallInventory & { paywallId: string })[]>(
      Prisma.sql`SELECT "paywallId", "maxSupply", sold, available
        FROM post_paywall_inventory WHERE "paywallId" IN (${Prisma.join(ids)})`,
    );
    for (const { paywallId, ...counts } of rows) inventory.set(paywallId, counts);
  }

  for (const paywall of paywalls) {
    if (!lockedPaywallsByPostId[paywall.postId]) {
      lockedPaywallsByPostId[paywall.postId] = {};
    }

    const counts = inventory.get(paywall.id);
    lockedPaywallsByPostId[paywall.postId][paywall.key] = {
      ...toLockedPaywall(paywall),
      ...(counts && { inventory: counts }),
    };
  }

  return lockedPaywallsByPostId;
}

export function collectAllFileIdsFromPost(post: PostWithPaywalls): string[] {
  const ids = new Set<string>();
  // Article covers can be independent of the document's image blocks.
  if (post.thumbnailFileId) ids.add(post.thumbnailFileId);

  for (const fileId of collectFileIdsFromStructure(
    (post.document?.structure as PostDocumentV1 | null) ?? null,
  )) {
    ids.add(fileId);
  }

  for (const paywall of post.paywalls ?? []) {
    if (paywall.thumbnailFileId) {
      ids.add(paywall.thumbnailFileId);
    }

    for (const fileId of collectFileIdsFromStructure(
      paywall.structure as PostDocumentV1 | null,
    )) {
      ids.add(fileId);
    }
  }

  return [...ids];
}

export function collectAllFileIdsFromPosts(posts: PostWithPaywalls[]): string[] {
  const ids = new Set<string>();

  for (const post of posts) {
    for (const fileId of collectAllFileIdsFromPost(post)) {
      ids.add(fileId);
    }
  }

  return [...ids];
}

function getAccessiblePaywallKeySet(
  accessiblePost: PostWithPaywalls | null | undefined,
): Set<string> {
  return new Set((accessiblePost?.paywalls ?? []).map((paywall) => paywall.key));
}

export function collectLockedThumbnailFileIdsFromPost(params: {
  originalPost: PostWithPaywalls | null | undefined;
  accessiblePost: PostWithPaywalls | null | undefined;
}): string[] {
  const { originalPost, accessiblePost } = params;

  if (!originalPost?.paywalls?.length) return [];

  const accessibleKeys = getAccessiblePaywallKeySet(accessiblePost);
  const ids = new Set<string>();

  for (const paywall of originalPost.paywalls) {
    if (accessibleKeys.has(paywall.key)) continue;
    if (paywall.thumbnailFileId) {
      ids.add(paywall.thumbnailFileId);
    }
  }

  return [...ids];
}

export function collectLockedThumbnailFileIdsFromPaywalls(
  paywalls: Array<{ thumbnailFileId?: string | null }>,
): string[] {
  const ids = new Set<string>();

  for (const paywall of paywalls) {
    if (paywall.thumbnailFileId) {
      ids.add(paywall.thumbnailFileId);
    }
  }

  return [...ids];
}

export function collectAllAccessibleFileIdsFromPost(
  post: PostWithPaywalls | null | undefined,
): string[] {
  if (!post) return [];
  return collectAllFileIdsFromPost(post);
}

export function collectAllAccessibleFileIdsFromPosts(
  posts: PostWithPaywalls[],
): string[] {
  return collectAllFileIdsFromPosts(posts);
}

export function collectDisplayFileIdsFromPost(params: {
  originalPost: PostWithPaywalls | null | undefined;
  accessiblePost: PostWithPaywalls | null | undefined;
}): string[] {
  const { originalPost, accessiblePost } = params;

  const ids = new Set<string>();

  for (const fileId of collectAllAccessibleFileIdsFromPost(accessiblePost)) {
    ids.add(fileId);
  }

  for (const fileId of collectLockedThumbnailFileIdsFromPost({
    originalPost,
    accessiblePost,
  })) {
    ids.add(fileId);
  }

  return [...ids];
}

export function collectDisplayFileIdsFromPosts(params: {
  originalPosts: PostWithPaywalls[];
  accessiblePosts: PostWithPaywalls[];
}): string[] {
  const { originalPosts, accessiblePosts } = params;

  const accessiblePostMap = new Map(accessiblePosts.map((post) => [post.id, post]));
  const ids = new Set<string>();

  for (const originalPost of originalPosts) {
    const accessiblePost = accessiblePostMap.get(originalPost.id);

    for (const fileId of collectDisplayFileIdsFromPost({
      originalPost,
      accessiblePost,
    })) {
      ids.add(fileId);
    }
  }

  return [...ids];
}
