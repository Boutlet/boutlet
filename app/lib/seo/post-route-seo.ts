import type { QueryClient } from '@tanstack/react-query';

import type { SafePost } from '~/common/types/data.types';
import { createUiTranslator } from '~/lib/i18n';
import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import { postDetailKey, PostDetailUnavailableError } from '~/lib/posts/post-detail';

import { buildPostSeoData } from './post-seo';

export type PostSeoRouteData = {
  scope: HomePostsScope;
  postId: string;
  page: HomePostsPage;
  generation?: number;
};

/** SSR uses only this request's loader. In the browser, follow the displayed query. */
export function getPostRouteSeo({
  data,
  root,
  urlLanguage,
  client,
}: {
  data: PostSeoRouteData;
  root?: { user?: { id: string } | null; lang: string };
  urlLanguage?: string;
  client?: QueryClient;
}) {
  if (
    root &&
    ((root.user?.id ?? null) !== data.scope.viewerId || root.lang !== data.scope.language)
  )
    return null;

  let page = data.page;
  if (client) {
    const { session, generation } = getListSession(client);
    if (
      !isListGenerationCurrent(client, data.generation) ||
      (generation > 0 && !session) ||
      (session &&
        (session.viewerId !== data.scope.viewerId ||
          session.language !== data.scope.language))
    )
      return null;
    const state = client.getQueryState<
      InfiniteListData<SafePost, HomePostsPage['resources']>
    >(postDetailKey(data.scope, data.postId));
    if (
      state?.error instanceof PostDetailUnavailableError ||
      state?.error instanceof ListScopeChangedError
    )
      return null;
    // A loaded empty page is unavailable; it must not fall back to stale loader data.
    if (state?.data) page = state.data.pages[0];
  }
  const post = page?.items[0];
  if (!post || post.id !== data.postId) return null;

  const ui = createUiTranslator(data.scope.language);
  return buildPostSeoData({
    post,
    filesById: page.resources.filesById,
    paywallsByKey: page.resources.paywallsByPostId[post.id],
    lockedPaywallsByKey: page.resources.lockedPaywallsByPostId[post.id],
    evaluatedAt: page.fetchedAt,
    language: data.scope.language,
    urlLanguage,
    fallbackText: ui('posts.postByAuthor', {
      name: post.author?.displayName || ui('posts.user_5c50d'),
    }),
  });
}
