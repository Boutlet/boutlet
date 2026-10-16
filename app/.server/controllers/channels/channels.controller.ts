import { data, type LoaderFunctionArgs } from 'react-router';

import { createStreamedList } from '~/.server/lib/create-streamed-list';
import { getRequestContext } from '~/.server/lib/request-context';
import {
  loadChannelDetail,
  loadCuratedChannelHighlight,
  loadCuratedChannels,
} from '~/.server/services/channels/curated-channels.service';
import {
  reportControllerError,
  withControllerErrorLog,
} from '~/.server/services/logs/error-log.service';
import { loadDiscoveryFeedPage } from '~/.server/services/posts/discovery-feed.service';
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import { getHomePostsScope } from '~/.server/services/posts/home-posts.service';
import type { ChannelHighlights } from '~/lib/channels/channel-directory.types';
import { channelPostsFilter } from '~/lib/channels/channel-feed';
import {
  CURATED_CHANNELS,
  type CuratedChannelSlug,
} from '~/lib/channels/curated-channels';
import { getDiscoverySelection } from '~/lib/posts/discovery-posts';

export const channelsLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'channelsLoader' },
  async ({ request, context }: LoaderFunctionArgs) => {
    const scope = await getHomePostsScope(getRequestContext(context));
    const channels = await loadCuratedChannels({ scope, signal: request.signal });
    const highlights: ChannelHighlights = {};
    const highlightErrors: CuratedChannelSlug[] = [];
    await Promise.all(
      CURATED_CHANNELS.map(async ({ slug }) => {
        if (!channels.some((channel) => channel.slug === slug)) return;
        try {
          highlights[slug] = await createStreamedList({
            signal: request.signal,
            load: (signal) => loadCuratedChannelHighlight({ scope, slug, signal }),
            reportError: (error) =>
              reportControllerError(error, {
                request,
                context,
                kind: 'loader',
                operation: `channelsLoader.highlight.${slug}`,
              }),
          });
        } catch {
          request.signal.throwIfAborted();
          highlightErrors.push(slug);
        }
      }),
    );
    request.signal.throwIfAborted();
    return data(
      { scope, channels, highlights, highlightErrors },
      { headers: PRIVATE_LIST_HEADERS },
    );
  },
);

export const channelDetailLoader = withControllerErrorLog(
  { kind: 'loader', operation: 'channelDetailLoader' },
  async ({ request, context, params }: LoaderFunctionArgs) => {
    const slug = params.channelSlug;
    const notFound = () =>
      new Response('Channel not found', { status: 404, headers: PRIVATE_LIST_HEADERS });
    if (!slug) throw notFound();
    const scope = await getHomePostsScope(getRequestContext(context));
    const channel = await loadChannelDetail({ scope, slug, signal: request.signal });
    if (!channel) throw notFound();
    const selection = getDiscoverySelection(new URL(request.url).searchParams);
    const { sort } = selection;
    const filters = channelPostsFilter(slug, sort, selection);
    const posts = createStreamedList({
      signal: request.signal,
      load: (signal) => loadDiscoveryFeedPage({ scope, filters, signal }),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'channelDetailLoader.posts',
        }),
    });
    return data(
      { scope, channel, sort, selection, filters, posts },
      { headers: PRIVATE_LIST_HEADERS },
    );
  },
);
