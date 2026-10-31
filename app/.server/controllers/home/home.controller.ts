import { data, type LoaderFunctionArgs } from 'react-router';

import { createStreamedList } from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { loadDiscoveryFeedPage } from '~/.server/services/posts/discovery-feed.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import {
  applyHomeLocaleHeaders,
  getHomeLocaleRedirect,
} from '~/lib/i18n/home-locale-redirect';
import { getDiscoverySelection } from '~/lib/posts/discovery-posts';
import { homePostsFilter } from '~/lib/posts/home-posts.types';

export const homeLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'homeLoader' },
  async ({ request, context, url }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const requestUrl = url ?? new URL(request.url);
    const homeRedirect = getHomeLocaleRedirect(
      requestUrl,
      ctx.getLanguage,
      request.method,
    );
    if (homeRedirect) throw homeRedirect;
    const scope = await getHomePostsScope(ctx);
    const selection = getDiscoverySelection(requestUrl.searchParams);
    const { sort } = selection;
    const filters = homePostsFilter(sort, selection);
    const posts = createStreamedList({
      signal: request.signal,
      load: (signal) => loadDiscoveryFeedPage({ scope, filters, signal }),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'homeLoader.posts',
        }),
    });
    return data(
      { scope, sort, selection, filters, posts },
      { headers: applyHomeLocaleHeaders(new Headers(PRIVATE_LIST_HEADERS)) },
    );
  },
);
