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
import { findUserPostsDataByHandle } from '~/.server/services/users/user.service';
import { userPinnedPostsFilter, userPostsFilter } from '~/lib/posts/post-list';

export const userPostsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'userPostsLoader' },
  async ({ request, context, params }: LoaderFunctionArgs) => {
    const handle = params.handle;
    if (!handle?.startsWith('@') || !/^@[a-zA-Z0-9_]{1,32}$/.test(handle))
      throw new Response('User not found', {
        status: 404,
        headers: PRIVATE_LIST_HEADERS,
      });
    const [author, scope] = await Promise.all([
      findUserPostsDataByHandle(handle.slice(1)),
      getHomePostsScope(getRequestContext(context)),
    ]);
    if (!author)
      throw new Response('User not found', {
        status: 404,
        headers: PRIVATE_LIST_HEADERS,
      });
    const load = (pinned: boolean) =>
      createStreamedList({
        signal: request.signal,
        load: (signal) =>
          loadHomePostsPage({
            scope,
            signal,
            filters: pinned
              ? userPinnedPostsFilter(author.id)
              : userPostsFilter(author.id),
          }),
        reportError: (error) =>
          reportControllerError(error, {
            request,
            context,
            kind: 'loader',
            operation: pinned ? 'userPostsLoader.pins' : 'userPostsLoader.posts',
          }),
      });
    return data(
      { author, scope, posts: load(false), pins: load(true) },
      { headers: PRIVATE_LIST_HEADERS },
    );
  },
);
