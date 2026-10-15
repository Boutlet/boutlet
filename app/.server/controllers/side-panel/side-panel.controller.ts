import type { LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import { loadSidePanelData } from '~/.server/services/side-panel/side-panel.service';
import { parseSidePanelRequest } from '~/.server/services/side-panel/side-panel-policy';
import {
  HOME_POSTS_SCOPE_HEADER,
  isSameHomePostsScope,
} from '~/lib/posts/home-posts.types';

const headers = { ...PRIVATE_LIST_HEADERS, Vary: 'Cookie, Accept-Language' };

export const sidePanelLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'sidePanelLoader' },
  async (args: LoaderFunctionArgs) => {
    const request = parseSidePanelRequest(new URL(args.request.url).searchParams);
    if (!request)
      return Response.json(
        { error: 'Invalid sidebar context' },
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
          { error: 'Invalid sidebar scope' },
          { status: 400, headers },
        );
      }
    }
    const result = await loadSidePanelData({
      scope,
      request,
      signal: args.request.signal,
      reportError: (error, section) =>
        reportControllerError(error, {
          ...args,
          kind: 'loader',
          operation: `sidePanelLoader.${section}`,
        }),
    });
    return Response.json(result, { headers });
  },
);
