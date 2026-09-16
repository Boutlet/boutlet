import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { findLatestPostDraft } from '~/.server/services/posts/post-draft.service';

export const composeLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'composeLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const user = await ctx.getUser();
    request.signal.throwIfAborted();
    const draft = user
      ? await findLatestPostDraft(user.id, ctx.getTheme() === 'light' ? 'light' : 'dark')
      : null;
    request.signal.throwIfAborted();
    return data(
      { viewerId: user?.id ?? null, draft },
      {
        headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' },
      },
    );
  },
);
