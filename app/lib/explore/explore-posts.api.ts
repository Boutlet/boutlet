import { safeFetch } from '~/lib/fetch';
import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import {
  DiscoveryCursorExpiredError,
  ListScopeChangedError,
} from '~/lib/posts/home-posts.api';
import { isRecord, toHomePostsPage } from '~/lib/posts/home-posts.dto';
import {
  HOME_POSTS_SCOPE_HEADER,
  type HomePostsPage,
  type HomePostsScope,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

import type { ExplorePostsRequest } from './explore.types';

export function explorePostsUrl(request: ExplorePostsRequest, cursor: string | null) {
  const params = new URLSearchParams(request);
  if (cursor) params.set('cursor', cursor);
  return `/resources/explore-posts?${params}`;
}

export function readExplorePostsPage(
  value: unknown,
  scope: HomePostsScope,
  request: ExplorePostsRequest,
): HomePostsPage {
  if (!isRecord(value) || !isRecord(value.scope))
    throw new TypeError('Invalid Explore response');
  if (!isSameHomePostsScope(value.scope as HomePostsScope, scope))
    throw new ListScopeChangedError();
  if (
    !isRecord(value.request) ||
    value.request.category !== request.category ||
    value.request.section !== request.section
  )
    throw new TypeError('Explore request changed');
  const page = value.page;
  if (!isRecord(page) || !isRecord(page.resources) || typeof page.fetchedAt !== 'number')
    throw new TypeError('Invalid Explore page');
  return toHomePostsPage(
    {
      ...page.resources,
      items: page.items,
      cursor: page.nextCursor,
      totalCount: page.totalCount,
    },
    page.fetchedAt,
  );
}

export async function fetchExplorePostsPage(
  scope: HomePostsScope,
  request: ExplorePostsRequest,
  cursor: string | null,
  signal: AbortSignal,
): Promise<HomePostsPage> {
  signal.throwIfAborted();
  const response = await safeFetch(explorePostsUrl(request, cursor), {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    credentials: 'include',
    cache: 'no-store',
    headers: {
      [HOME_POSTS_SCOPE_HEADER]: JSON.stringify(scope),
      [UI_LANGUAGE_HEADER]: scope.language,
    },
  });
  signal.throwIfAborted();
  if (response.ok === false) {
    if (response.status === 409) {
      const code = isRecord(response.data) ? response.data.code : undefined;
      if (code === 'DISCOVERY_CURSOR_EXPIRED' || code === 'INVALID_DISCOVERY_CURSOR')
        throw new DiscoveryCursorExpiredError();
      throw new ListScopeChangedError();
    }
    throw (
      response.cause ?? new Error(`Explore unavailable (${response.status ?? 'network'})`)
    );
  }
  return readExplorePostsPage(response.data, scope, request);
}
