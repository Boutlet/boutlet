import { Buffer } from 'node:buffer';

import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import {
  HOME_POSTS_PAGE_SIZE,
  HOME_POSTS_SCOPE_HEADER,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

import { InvalidException } from '../../lib/exceptions';

export const PRIVATE_LIST_HEADERS = { 'Cache-Control': 'private, no-store' };

/** JSON's native Date/Decimal toJSON support plus lossless BigInt conversion. */
export function serializeListValue(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value, (_key, entry) =>
      typeof entry === 'bigint' ? entry.toString() : entry,
    ),
  );
}

export function toHomePostsPage(result: Record<string, unknown>): HomePostsPage {
  if (
    !Array.isArray(result.items) ||
    result.items.some((item) => !item || typeof item.id !== 'string')
  ) {
    throw new TypeError('Posts query returned an invalid item collection');
  }
  const cursor = result.cursor;
  if (cursor != null && typeof cursor !== 'string') {
    throw new TypeError('Posts query returned an invalid cursor');
  }
  return serializeListValue({
    items: result.items,
    nextCursor: cursor === 'NOT_ACCESSIBLE' ? null : (cursor ?? null),
    resources: {
      filesById: result.filesById ?? {},
      linkPreviewsById: result.linkPreviewsById ?? {},
      codeHtmlsByPostId: result.codeHtmlsByPostId ?? {},
      paywallsByPostId: result.paywallsByPostId ?? {},
      lockedPaywallsByPostId: result.lockedPaywallsByPostId ?? {},
    },
    fetchedAt: Date.now(),
  }) as HomePostsPage;
}

function validId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value);
}

function validCursorDate(value: unknown) {
  if (!value || typeof value !== 'object') return false;
  const date = value as { $type?: unknown; value?: unknown };
  return (
    date.$type === 'Date' &&
    typeof date.value === 'number' &&
    Number.isInteger(date.value) &&
    Number.isFinite(new Date(date.value).getTime())
  );
}

/** Only this feed's server-issued composite cursor is accepted, never Prisma filters. */
export function readHomePostsCursor(url: string): string | null {
  const params = new URL(url).searchParams;
  if (
    [...params.keys()].some((key) => key !== 'cursor') ||
    params.getAll('cursor').length > 1
  ) {
    throw new InvalidException('Unsupported posts query');
  }
  const cursor = params.get('cursor');
  if (!cursor) return null;
  try {
    if (cursor.length > 2_048 || !/^[a-zA-Z0-9_-]+$/.test(cursor)) throw new Error();
    const envelope = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    const values = envelope?.values;
    if (
      envelope?.v !== 1 ||
      !values ||
      Object.keys(values).sort().join(',') !== 'createdAt,id,publishedAt' ||
      !validId(values.id) ||
      !validCursorDate(values.createdAt) ||
      !validCursorDate(values.publishedAt)
    )
      throw new Error();
    return cursor;
  } catch {
    throw new InvalidException('Invalid posts cursor');
  }
}

export function readRefreshPostIds(body: unknown): string[] {
  if (!body || typeof body !== 'object' || !('postIds' in body)) {
    throw new InvalidException('postIds is required');
  }
  const ids = body.postIds;
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > HOME_POSTS_PAGE_SIZE ||
    !ids.every(validId)
  ) {
    throw new InvalidException('postIds must contain between 1 and 20 valid IDs');
  }
  return [...new Set(ids)];
}

/** The client scope is an expectation, never the authority for authentication. */
export function assertHomePostsScope(request: Request, scope: HomePostsScope) {
  const expected = request.headers.get(HOME_POSTS_SCOPE_HEADER);
  if (!expected) return;
  let parsed: HomePostsScope;
  try {
    if (expected.length > 512) throw new Error();
    parsed = JSON.parse(expected);
    if (
      !parsed ||
      !(parsed.viewerId === null || validId(parsed.viewerId)) ||
      typeof parsed.language !== 'string' ||
      !['light', 'dark'].includes(parsed.theme)
    )
      throw new Error();
  } catch {
    throw new InvalidException('Invalid list scope');
  }
  if (!isSameHomePostsScope(parsed, scope)) {
    throw Response.json(
      { code: 'LIST_SCOPE_CHANGED', scope },
      { status: 409, headers: PRIVATE_LIST_HEADERS },
    );
  }
}
