import { uiText } from '~/lib/i18n';

import type { HomePostsPage } from './home-posts.types';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Both the serialized loader result and Fastify JSON enter the cache through here. */
export function toHomePostsPage(result: unknown, fetchedAt = Date.now()): HomePostsPage {
  if (
    !isRecord(result) ||
    !Array.isArray(result.items) ||
    result.items.some((item) => !isRecord(item) || typeof item.id !== 'string') ||
    !Number.isFinite(fetchedAt) ||
    fetchedAt < 0
  ) {
    throw new TypeError(uiText('posts.weCouldnTReadThePostListResponse_f612d'));
  }
  const cursor = result.cursor;
  if (cursor != null && typeof cursor !== 'string') {
    throw new TypeError(uiText('posts.thePostListCursorIsnTValid_6f395'));
  }
  const totalCount = result.totalCount;
  if (
    totalCount !== undefined &&
    (typeof totalCount !== 'number' ||
      !Number.isSafeInteger(totalCount) ||
      totalCount < 0)
  ) {
    throw new TypeError(uiText('posts.weCouldnTReadTheTotalPostCount_c00b9'));
  }
  const resources: Record<string, unknown> = {};
  for (const key of [
    'filesById',
    'linkPreviewsById',
    'codeHtmlsByPostId',
    'paywallsByPostId',
    'lockedPaywallsByPostId',
  ]) {
    const value = result[key] ?? {};
    if (!isRecord(value))
      throw new TypeError(uiText('posts.weCouldnTReadThePostResources_d632e'));
    resources[key] = value;
  }
  return {
    items: result.items,
    nextCursor: cursor === 'NOT_ACCESSIBLE' ? null : (cursor ?? null),
    resources,
    fetchedAt,
    ...(totalCount !== undefined && { totalCount }),
  } as HomePostsPage;
}
