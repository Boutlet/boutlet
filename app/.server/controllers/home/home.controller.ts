import { data, type LoaderFunctionArgs } from 'react-router';

import { createStreamedList } from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import {
  getHomePostsScope,
  loadHomePostsPage,
} from '~/.server/services/posts/home-posts.service';
import { getHomeFeedSort, homePostsFilter } from '~/lib/posts/home-posts.types';

export const homeLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'homeLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(context));
    const sort = getHomeFeedSort(new URL(request.url).searchParams.get('sort'));
    const filters = homePostsFilter(sort);
    const posts = createStreamedList({
      signal: request.signal,
      load: (signal) => loadHomePostsPage({ scope, filters, signal }),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'homeLoader.posts',
        }),
    });
    return data({ scope, sort, filters, posts }, { headers: PRIVATE_LIST_HEADERS });
  },
);
