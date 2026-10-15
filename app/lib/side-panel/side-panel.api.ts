import { safeFetch } from '~/lib/fetch';
import { UI_LANGUAGE_HEADER } from '~/lib/i18n/request-language';
import { ListScopeChangedError } from '~/lib/posts/home-posts.api';
import { isRecord, toHomePostsPage } from '~/lib/posts/home-posts.dto';
import {
  HOME_POSTS_SCOPE_HEADER,
  type HomePostsScope,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

import type { SidePanelData, SidePanelRequest } from './side-panel.types';

export const SIDE_PANEL_POST_GROUPS = [
  'source',
  'parent',
  'recruitments',
  'signals',
  'missions',
  'connections',
  'stories',
  'authors',
] as const;

export function sidePanelUrl(request: SidePanelRequest) {
  const params = new URLSearchParams({ context: request.context });
  for (const key of ['postId', 'channelId', 'symbol'] as const) {
    if (request[key]) params.set(key, request[key]);
  }
  return `/resources/side-panel?${params}`;
}

export function readSidePanelData(value: unknown, scope: HomePostsScope): SidePanelData {
  if (!isRecord(value) || !isRecord(value.scope))
    throw new TypeError('Invalid side panel response');
  if (!isSameHomePostsScope(value.scope as HomePostsScope, scope))
    throw new ListScopeChangedError();
  if (!Array.isArray(value.topics) || !Array.isArray(value.channels))
    throw new TypeError('Invalid side panel discovery data');
  const data = { ...value } as SidePanelData;
  for (const key of SIDE_PANEL_POST_GROUPS) {
    const page = value[key];
    if (page == null) {
      data[key] = null;
      continue;
    }
    if (
      !isRecord(page) ||
      !isRecord(page.resources) ||
      typeof page.fetchedAt !== 'number'
    )
      throw new TypeError('Invalid side panel posts');
    const normalized = toHomePostsPage(
      {
        ...page.resources,
        items: page.items,
        cursor: page.nextCursor,
        totalCount: page.totalCount,
      },
      page.fetchedAt,
    );
    data[key] = normalized.items.length ? normalized : null;
  }
  return data;
}

export async function fetchSidePanelData(
  scope: HomePostsScope,
  request: SidePanelRequest,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  const response = await safeFetch(sidePanelUrl(request), {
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
    if (response.status === 409) throw new ListScopeChangedError();
    throw (
      response.cause ??
      new Error(`Side panel unavailable (${response.status ?? 'network'})`)
    );
  }
  const data = readSidePanelData(response.data, scope);
  if (data.context !== request.context) throw new TypeError('Side panel context changed');
  return data;
}
