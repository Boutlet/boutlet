import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useDesktopQuery } from '~/hooks/use-media-query';
import useRootLoaderData from '~/hooks/use-root-loader-data';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import type { SidePanelRequest } from './side-panel.types';
import { fromSidePanelCache, sidePanelOptions } from './side-panel-cache';

export function useSidePanelData(request: SidePanelRequest) {
  const root = useRootLoaderData();
  const desktop = useDesktopQuery();
  const client = useQueryClient();
  const scope: HomePostsScope = {
    viewerId: root?.user?.id ?? null,
    language: root?.lang ?? 'en',
  };
  const enabled = desktop && !!root;
  const query = useQuery({
    ...sidePanelOptions(client, scope, request),
    enabled,
    refetchOnMount: 'always',
    refetchInterval: enabled ? 60_000 : false,
  });
  return {
    ...query,
    scope,
    isInitialPending: enabled && query.isPending,
    data:
      enabled && !query.error && query.data ? fromSidePanelCache(query.data) : undefined,
  };
}
