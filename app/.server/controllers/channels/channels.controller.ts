import { data, type LoaderFunctionArgs } from 'react-router';

import { createStreamedList } from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import {
  loadCuratedChannelPosts,
  loadCuratedChannels,
} from '~/.server/services/channels/curated-channels.service';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import {
  PRIVATE_LIST_HEADERS,
  toHomePostsPage,
} from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import { getCuratedChannelSlug } from '~/lib/channels/curated-channels';

export const channelsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'channelsLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(context));
    const selectedSlug = getCuratedChannelSlug(
      new URL(request.url).searchParams.get('channel'),
    );
    const channels = await loadCuratedChannels({ scope, signal: request.signal });
    const selectedChannel = channels.find((channel) => channel.slug === selectedSlug);
    let popular = toHomePostsPage({ items: [], cursor: null });
    let hasPostsError = false;
    if (selectedChannel) {
      try {
        popular = await createStreamedList({
          signal: request.signal,
          load: (signal) =>
            loadCuratedChannelPosts({ scope, slug: selectedSlug, signal }),
          reportError: (error) =>
            reportControllerError(error, {
              request,
              context,
              kind: 'loader',
              operation: 'channelsLoader.popular',
            }),
        });
      } catch {
        request.signal.throwIfAborted();
        hasPostsError = true;
      }
    }
    request.signal.throwIfAborted();
    return data(
      {
        scope,
        channels,
        selectedSlug,
        popular,
        hasPostsError,
      },
      { headers: PRIVATE_LIST_HEADERS },
    );
  },
);
