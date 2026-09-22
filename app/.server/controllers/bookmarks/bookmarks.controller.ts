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
import { BOOKMARK_POSTS_FILTER } from '~/lib/posts/post-list';

export const bookmarksLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'bookmarksLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(context));
    // A direct guest visit shows the login prompt without querying private posts.
    const posts = scope.viewerId
      ? createStreamedList({
          signal: request.signal,
          load: (signal) =>
            loadHomePostsPage({ scope, signal, filters: BOOKMARK_POSTS_FILTER }),
          reportError: (error) =>
            reportControllerError(error, {
              request,
              context,
              kind: 'loader',
              operation: 'bookmarksLoader.posts',
            }),
        })
      : undefined;
    return data({ scope, posts }, { headers: PRIVATE_LIST_HEADERS });
  },
);
