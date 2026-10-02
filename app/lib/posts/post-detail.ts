import { type QueryClient } from '@tanstack/react-query';

import { uiText } from '~/lib/i18n';
import { createInfiniteListOptions } from '~/lib/lists/infinite-list';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import { webSessionGet } from '~/lib/web-session-fetch';

import { ListScopeChangedError } from './home-posts.api';
import { isRecord, toHomePostsPage } from './home-posts.dto';
import type { HomePostsScope } from './home-posts.types';

export class PostDetailUnavailableError extends Error {
  constructor() {
    super(uiText('posts.thisPostCouldnTBeFoundOrIsnTAvailable_fe321'));
    this.name = 'PostDetailUnavailableError';
  }
}

/** A one-page post list lets reactions, bookmarks and comments share entity updates. */
export const postDetailKey = (scope: HomePostsScope, postId: string) =>
  ['lists', 'posts', scope, { postId }] as const;

export function toPostDetailPage(value: unknown, postId: string) {
  if (!isRecord(value) || !isRecord(value.post) || value.post.id !== postId)
    throw new PostDetailUnavailableError();
  return toHomePostsPage({
    items: [value.post],
    cursor: null,
    filesById: value.filesById,
    linkPreviewsById: value.linkPreviewsById,
    codeHtmlsByPostId: { [postId]: value.codeHtmlsById ?? {} },
    paywallsByPostId: { [postId]: value.paywallsByKey ?? {} },
    lockedPaywallsByPostId: { [postId]: value.lockedPaywallsByKey ?? {} },
  });
}

export function postDetailOptions(
  client: QueryClient,
  scope: HomePostsScope,
  postId: string,
) {
  return createInfiniteListOptions({
    queryKey: postDetailKey(scope, postId),
    fetchPage: async ({ signal }) => {
      const generation = getListSession(client).generation;
      const response = await webSessionGet(`/api/posts/${encodeURIComponent(postId)}`, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
        credentials: 'include',
        cache: 'no-store',
        headers: { 'X-Boutlet-Comment-Viewer': scope.viewerId ?? 'anonymous' },
      });
      signal.throwIfAborted();
      if (
        !isListGenerationCurrent(client, generation) ||
        (!response.ok && response.status === 409)
      )
        throw new ListScopeChangedError();
      if (!response.ok && [401, 403, 404].includes(response.status ?? 0))
        throw new PostDetailUnavailableError();
      if (!response.ok)
        throw new Error(uiText('posts.weCouldnTLoadThisPost_600e2', {}, scope.language));
      return toPostDetailPage(response.data, postId);
    },
  });
}

// Action revalidation must not reuse the detail from the previous language/session.
const reloads = new WeakSet<QueryClient>();
export function forcePostDetailReload(client: QueryClient) {
  reloads.add(client);
}
export function consumePostDetailReload(client: QueryClient) {
  const force = reloads.has(client);
  reloads.delete(client);
  return force;
}
