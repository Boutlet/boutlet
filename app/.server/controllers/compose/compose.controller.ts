import { data, type LoaderFunctionArgs } from 'react-router';

import { getRequestContext } from '~/.server/lib/request-context';
import { findWritableComposeChannel } from '~/.server/services/channels/compose-channel.service';
import { withControllerErrorLog } from '~/.server/services/logs/error-log.service';
import { findLatestPostDraft } from '~/.server/services/posts/post-draft.service';

const composeHeaders = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

export const composeLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'composeLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const ctx = getRequestContext(context);
    const user = await ctx.getUser();
    request.signal.throwIfAborted();
    const search = new URL(request.url).searchParams;
    const channelSlug = search.get('channelSlug');
    const channel =
      user && channelSlug
        ? await findWritableComposeChannel(channelSlug, user.id, request.signal)
        : null;
    const draft = user
      ? await findLatestPostDraft(
          user.id,
          ctx.getTheme() === 'light' ? 'light' : 'dark',
          // Invalid destinations fall back to personal drafts, never another channel.
          search.has('channelSlug') ? (channel?.id ?? null) : undefined,
          search.get('draftId') || undefined,
        )
      : null;
    // Resume the latest draft's destination only on the initial visit. Later URL
    // changes update the destination without replacing the open document.
    const initialChannel =
      !search.has('channelSlug') && user && draft?.draft?.channel
        ? await findWritableComposeChannel(
            draft.draft.channel.slug,
            user.id,
            request.signal,
          )
        : channel;
    request.signal.throwIfAborted();
    return data(
      { viewerId: user?.id ?? null, draft, channel, initialChannel },
      { headers: composeHeaders },
    );
  },
);
