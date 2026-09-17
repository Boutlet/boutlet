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
import { PRIVATE_LIST_HEADERS } from '~/.server/services/posts/home-posts.dto';
import {
  getHomePostsScope,
  loadHomePostsPage,
} from '~/.server/services/posts/home-posts.service';
import type { ChannelHighlights } from '~/lib/channels/channel-directory.types';
import { channelPostsFilter, getChannelFeedSort } from '~/lib/channels/channel-feed';
import {
  CURATED_CHANNELS,
  type CuratedChannelSlug,
} from '~/lib/channels/curated-channels';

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
    const sort = getChannelFeedSort(new URL(request.url).searchParams.get('sort'));
    const filters = channelPostsFilter(slug, sort);
    const posts = createStreamedList({
      signal: request.signal,
      load: (signal) => loadHomePostsPage({ scope, filters, signal }),
      reportError: (error) =>
        reportControllerError(error, {
          request,
          context,
          kind: 'loader',
          operation: 'channelDetailLoader.posts',
        }),
    });
    return data(
      { scope, channel, sort, filters, posts },
      { headers: PRIVATE_LIST_HEADERS },
    );
  },
);
