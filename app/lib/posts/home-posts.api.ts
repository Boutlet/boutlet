import { postsList } from '~/lib/api/posts/posts-list.api';
import { type FetchJsonResult, safeFetch } from '~/lib/fetch';
import { uiText } from '~/lib/i18n';
import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { webSessionGet } from '~/lib/web-session-fetch';

import { isRecord, toHomePostsPage } from './home-posts.dto';
import {
  HOME_POSTS_QUERY,
  HOME_POSTS_SCOPE_HEADER,
  type HomePostsFilesResponse,
  type HomePostsMeta,
  type HomePostsPage,
  type HomePostsScope,
  isSameHomePostsScope,
} from './home-posts.types';
import { PostConnectionsUnavailableError } from './post-connections';
import type { PostListFilters } from './post-list';

export class ListScopeChangedError extends Error {
  constructor() {
    super(uiText('posts.yourAccountOrListSettingsHaveChanged_e21f9'));
    this.name = 'ListScopeChangedError';
  }
}

export class DiscoveryCursorExpiredError extends Error {
  constructor() {
    super('Discovery snapshot expired');
    this.name = 'DiscoveryCursorExpiredError';
  }
}

function requestOptions(scope: HomePostsScope, signal: AbortSignal): RequestInit {
  return {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    credentials: 'include',
    cache: 'no-store',
    headers: {
      [HOME_POSTS_SCOPE_HEADER]: JSON.stringify(scope),
      [UI_LANGUAGE_HEADER]: scope.language,
    },
  };
}

function readResponse(response: FetchJsonResult<unknown>, scope: HomePostsScope) {
  if (response.ok === false) {
    if (response.status === 409 && isRecord(response.data)) {
      const code =
        response.data.code ??
        (isRecord(response.data.error) ? response.data.error.code : undefined);
      if (code === 'LIST_SCOPE_CHANGED') throw new ListScopeChangedError();
      if (code === 'DISCOVERY_CURSOR_EXPIRED' || code === 'INVALID_DISCOVERY_CURSOR')
        throw new DiscoveryCursorExpiredError();
    }
    if (response.cause) throw response.cause;
    throw new Error(
      uiText(
        'posts.weCouldnTLoadTheListValue_9548e',
        { p0: response.status ?? 'network' },
        scope.language,
      ),
    );
  }
  const result = response.data;
  if (!isRecord(result) || !isRecord(result.meta) || !isRecord(result.meta.scope)) {
    throw new TypeError(
      uiText('posts.weCouldnTReadThePostListDetails_6aa78', {}, scope.language),
    );
  }
  const { meta } = result;
  const actual = meta.scope as Record<string, unknown>;
  if (
    !(actual.viewerId === null || typeof actual.viewerId === 'string') ||
    typeof actual.language !== 'string' ||
    typeof meta.fetchedAt !== 'number' ||
    !Number.isFinite(meta.fetchedAt) ||
    meta.fetchedAt < 0
  )
    throw new TypeError(
      uiText('posts.weCouldnTReadThePostListDetails_6aa78', {}, scope.language),
    );
  if (!isSameHomePostsScope(actual as HomePostsScope, scope))
    throw new ListScopeChangedError();
  return {
    result,
    meta: {
      scope: { viewerId: actual.viewerId, language: actual.language },
      fetchedAt: meta.fetchedAt,
    } as HomePostsMeta,
  };
}

export async function fetchPostListPage(
  scope: HomePostsScope,
  cursor: string | null,
  signal: AbortSignal,
  filters: PostListFilters = HOME_POSTS_QUERY,
): Promise<HomePostsPage> {
  signal.throwIfAborted();
  if (filters.participationPreview && (!filters.connectedToPostId || cursor))
    throw new TypeError('Participation previews require a source without pagination');
  const query = new URLSearchParams();
  if (filters.discovery) {
    for (const [key, value] of Object.entries({
      ...filters.discovery,
      limit: filters.limit ?? 20,
    })) {
      if (Array.isArray(value)) {
        for (const item of value) query.append(key, item);
      } else if (value != null) query.set(key, String(value));
    }
    if (cursor) query.set('cursor', cursor);
  }
  const response = filters.participationPreview
    ? await webSessionGet(
        `/resources/post-participations?${new URLSearchParams({ postId: filters.connectedToPostId! })}`,
        requestOptions(scope, signal),
      )
    : filters.discovery
      ? await webSessionGet(
          `/api/posts/discovery?${query}`,
          requestOptions(scope, signal),
        )
      : await postsList(
          { ...filters, ...(cursor && { cursor }) },
          requestOptions(scope, signal),
        );
  signal.throwIfAborted();
  if (
    filters.connectedToPostId &&
    !response.ok &&
    [403, 404].includes(response.status ?? 0)
  )
    throw new PostConnectionsUnavailableError();
  const { result, meta } = readResponse(response, scope);
  return toHomePostsPage(result, meta.fetchedAt);
}

export async function refreshHomePostFiles(
  scope: HomePostsScope,
  postId: string,
  signal: AbortSignal,
): Promise<HomePostsFilesResponse> {
  signal.throwIfAborted();
  const options = requestOptions(scope, signal);
  const response = await safeFetch('/api/posts/files/refresh', {
    ...options,
    method: 'POST',
    headers: { ...options.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ postIds: [postId] }),
  });
  signal.throwIfAborted();
  const { result, meta } = readResponse(response, scope);
  if (!isRecord(result.filesById))
    throw new TypeError(
      uiText('posts.weCouldnTReadTheFileResponse_a3f22', {}, scope.language),
    );
  return {
    scope: meta.scope,
    filesById: result.filesById as HomePostsFilesResponse['filesById'],
  };
}

export const fetchHomePostsPage = fetchPostListPage;
