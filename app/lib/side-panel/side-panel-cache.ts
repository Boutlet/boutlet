import type { QueryClient } from '@tanstack/react-query';

import { getListSession, isListGenerationCurrent } from '~/lib/lists/list-session';
import type { InfiniteListData } from '~/lib/lists/types';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import type {
  HomePostsPage,
  HomePostsResources,
  HomePostsScope,
} from '~/lib/posts/home-posts.types';

import { fetchSidePanelData, SIDE_PANEL_POST_GROUPS } from './side-panel.api';
import type { SidePanelData, SidePanelRequest } from './side-panel.types';

type Group = (typeof SIDE_PANEL_POST_GROUPS)[number];
export type SidePanelCache = InfiniteListData<
  HomePostsPage['items'][number],
  HomePostsResources
> & {
  panel: Omit<SidePanelData, Group>;
  groups: Partial<Record<Group, { ids: string[]; fetchedAt: number }>>;
};
export const sidePanelKey = (scope: HomePostsScope, request: SidePanelRequest) =>
  [
    'lists',
    'posts',
    scope,
    { source: 'side-panel', request, excludeBlockedUsers: true },
  ] as const;

/** One normal post cache owns both the request and rows, so mutations cancel stale requests too. */
export function toSidePanelCache(data: SidePanelData): SidePanelCache {
  const resources: HomePostsResources = {
    filesById: {},
    linkPreviewsById: {},
    codeHtmlsByPostId: {},
    paywallsByPostId: {},
    lockedPaywallsByPostId: {},
  };
  const items = new Map<string, HomePostsPage['items'][number]>();
  const groups: SidePanelCache['groups'] = {};
  for (const group of SIDE_PANEL_POST_GROUPS) {
    const page = data[group];
    if (!page) continue;
    groups[group] = { ids: page.items.map((post) => post.id), fetchedAt: page.fetchedAt };
    for (const post of page.items) items.set(post.id, post);
    for (const key of Object.keys(resources) as Array<keyof HomePostsResources>)
      Object.assign(resources[key], page.resources[key]);
  }
  const panel: SidePanelCache['panel'] = {
    scope: data.scope,
    context: data.context,
    season: data.season,
    topics: data.topics,
    channels: data.channels,
  };
  return {
    panel,
    groups,
    pages: [
      { items: [...items.values()], resources, nextCursor: null, fetchedAt: Date.now() },
    ],
    pageParams: [null],
  };
}

export function fromSidePanelCache(cache: SidePanelCache): SidePanelData {
  const page = cache.pages[0];
  const posts = new Map(page.items.map((post) => [post.id, post]));
  const data = { ...cache.panel } as SidePanelData;
  for (const group of SIDE_PANEL_POST_GROUPS) {
    const metadata = cache.groups[group];
    const items =
      metadata?.ids.flatMap((id) => (posts.has(id) ? [posts.get(id)!] : [])) ?? [];
    data[group] = items.length
      ? { ...page, fetchedAt: metadata!.fetchedAt, items }
      : null;
  }
  return data;
}

export function sidePanelOptions(
  client: QueryClient,
  scope: HomePostsScope,
  request: SidePanelRequest,
) {
  return {
    queryKey: sidePanelKey(scope, request),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const generation = getListSession(client).generation;
      const result = await fetchSidePanelData(scope, request, signal);
      if (!isListGenerationCurrent(client, generation)) throw new ListScopeChangedError();
      return toSidePanelCache(result);
    },
    staleTime: 60_000,
    gcTime: 120_000,
    retry: false as const,
  };
}
