import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { loadCuratedChannels } from '~/.server/services/channels/curated-channels.service';
import { loadExploreData } from '~/.server/services/explore/explore.service';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import {
  getHomePostsScope,
  loadHomePostsPage,
} from '~/.server/services/posts/home-posts.service';
import { getExploreParams } from '~/lib/explore/explore-filters';

export const exploreLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'exploreLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(context));
    const { category, query, sort } = getExploreParams(new URL(request.url).searchParams);
    const result = await loadExploreData(
      { scope, category, query, sort, signal: request.signal },
      {
        loadChannels: loadCuratedChannels,
        loadPage: loadHomePostsPage,
        reportError: (error, operation) =>
          reportControllerError(error, {
            request,
            context,
            kind: 'loader',
            operation: `exploreLoader.${operation}`,
          }),
      },
    );
    return data(result, { headers: PRIVATE_LIST_HEADERS });
  },
);
