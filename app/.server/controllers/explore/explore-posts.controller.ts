import type { LoaderFunctionArgs } from 'react-router';

import { createStreamedList } from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import { loadExplorePosts } from '~/.server/services/explore/explore-posts.service';
import { parseExplorePostsQuery } from '~/.server/services/explore/explore-posts-policy';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import type { ExplorePostsResponse } from '~/lib/explore/explore.types';
import {
  HOME_POSTS_SCOPE_HEADER,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

const headers = { ...PRIVATE_LIST_HEADERS, Vary: 'Cookie, Accept-Language' };

export const explorePostsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'explorePostsLoader' },
  async (args: LoaderFunctionArgs) => {
    const query = parseExplorePostsQuery(new URL(args.request.url).searchParams);
    if (!query)
      return Response.json(
        { error: 'Invalid Explore posts request' },
        { status: 400, headers },
      );
    const scope = await getHomePostsScope(getRequestContext(args.context));
    const requestedScope = args.request.headers.get(HOME_POSTS_SCOPE_HEADER);
    if (requestedScope) {
      try {
        const expected = JSON.parse(requestedScope);
        if (!expected || !isSameHomePostsScope(expected, scope))
          return Response.json({ code: 'LIST_SCOPE_CHANGED' }, { status: 409, headers });
      } catch {
        return Response.json(
          { error: 'Invalid Explore posts scope' },
          { status: 400, headers },
        );
      }
    }
    try {
      const page = await createStreamedList({
        signal: args.request.signal,
        load: (signal) => loadExplorePosts({ scope, ...query, signal }),
        reportError: (error) =>
          reportControllerError(error, {
            ...args,
            kind: 'loader',
            operation: 'explorePostsLoader.page',
          }),
      });
      const result: ExplorePostsResponse = { scope, request: query.request, page };
      return Response.json(result, { headers });
    } catch (error) {
      if (
        error instanceof Error &&
        'status' in error &&
        (error.status === 409 || error.status === 503)
      ) {
        return Response.json({ code: error.message }, { status: error.status, headers });
      }
      throw error;
    }
  },
);
