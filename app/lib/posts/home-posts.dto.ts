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
    throw new TypeError('포스트 목록 응답 형식이 올바르지 않습니다.');
  }
  const cursor = result.cursor;
  if (cursor != null && typeof cursor !== 'string') {
    throw new TypeError('포스트 목록 cursor 형식이 올바르지 않습니다.');
  }
  const totalCount = result.totalCount;
  if (
    totalCount !== undefined &&
    (typeof totalCount !== 'number' ||
      !Number.isSafeInteger(totalCount) ||
      totalCount < 0)
  ) {
    throw new TypeError('포스트 목록 전체 개수 형식이 올바르지 않습니다.');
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
      throw new TypeError('포스트 리소스 응답 형식이 올바르지 않습니다.');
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
