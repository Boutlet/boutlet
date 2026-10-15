import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  LeaderboardSeasonNotFoundError,
  loadLeaderboardData,
} from '~/.server/services/leaderboard/leaderboard.service';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import { parseLeaderboardQuery } from '~/lib/leaderboard/queries';

export const LEADERBOARD_HEADERS = {
  ...PRIVATE_LIST_HEADERS,
  Vary: 'Cookie, Accept-Language',
};

export const leaderboardLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'leaderboardLoader' },
  async (args: LoaderFunctionArgs) => {
    args.request.signal.throwIfAborted();
    const query = parseLeaderboardQuery(new URL(args.request.url).searchParams);
    if (!query)
      throw new Response('Invalid leaderboard query', {
        status: 400,
        headers: LEADERBOARD_HEADERS,
      });
    const scope = await getHomePostsScope(getRequestContext(args.context));
    try {
      const result = await loadLeaderboardData({
        scope,
        query,
        signal: args.request.signal,
      });
      args.request.signal.throwIfAborted();
      return data(result, { headers: LEADERBOARD_HEADERS });
    } catch (error) {
      args.request.signal.throwIfAborted();
      if (error instanceof LeaderboardSeasonNotFoundError)
        throw new Response('Season not found', {
          status: 404,
          headers: LEADERBOARD_HEADERS,
        });
      throw error;
    }
  },
);
