import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  ActivitySeasonNotFoundError,
  loadActivityData,
} from '~/.server/services/activity/activity.service';
import { ActivityTargetNotFoundError } from '~/.server/services/activity/activity-focus';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import { parseActivityQuery } from '~/lib/activity/queries';

export const ACTIVITY_HEADERS = {
  ...PRIVATE_LIST_HEADERS,
  Vary: 'Cookie, Accept-Language',
};
export const activityLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'activityLoader' },
  async (args: LoaderFunctionArgs) => {
    args.request.signal.throwIfAborted();
    const query = parseActivityQuery(new URL(args.request.url).searchParams);
    if (!query)
      throw new Response('Invalid activity query', {
        status: 400,
        headers: ACTIVITY_HEADERS,
      });
    const scope = await getHomePostsScope(getRequestContext(args.context));
    if (!scope.viewerId)
      throw new Response('Authentication required', {
        status: 401,
        headers: ACTIVITY_HEADERS,
      });
    try {
      const result = await loadActivityData({
        scope,
        query,
        signal: args.request.signal,
      });
      args.request.signal.throwIfAborted();
      return data(result, { headers: ACTIVITY_HEADERS });
    } catch (error) {
      args.request.signal.throwIfAborted();
      if (error instanceof ActivityTargetNotFoundError)
        throw new Response('Activity target not found', {
          status: 404,
          headers: ACTIVITY_HEADERS,
        });
      if (error instanceof ActivitySeasonNotFoundError)
        throw new Response('Season not found', {
          status: 404,
          headers: ACTIVITY_HEADERS,
        });
      throw error;
    }
  },
);
