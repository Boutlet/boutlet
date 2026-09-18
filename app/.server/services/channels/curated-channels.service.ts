import { ChannelStatus, ChannelVisibility } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { getNowUtc } from '~/.server/lib/utils';
import {
  serializeListValue,
  toHomePostsPage,
} from '~/.server/services/posts/home-posts.dto';
import { searchPostsList } from '~/.server/services/posts/posts-list.service';
import type { ChannelData } from '~/common/types/data.types';
import type { ChannelHighlightPost } from '~/lib/channels/channel-directory.types';
import { channelPostsFilter } from '~/lib/channels/channel-feed';
import {
  CURATED_CHANNELS,
  type CuratedChannelSlug,
} from '~/lib/channels/curated-channels';
import type { HomePostsScope } from '~/lib/posts/home-posts.types';

import { getChannelSelect } from './channel.service';
import { toChannelHighlightPost } from './channel-highlight.dto';

// These pages are public discovery surfaces. Link-only/private/inactive channels
// stay undiscoverable even when a viewer happens to be a member.
const discoverableChannelWhere = {
  status: ChannelStatus.ACTIVE,
  visibility: { in: [ChannelVisibility.PUBLIC, ChannelVisibility.SYSTEM] },
  deletedAt: null,
  linkOnly: false,
};

type ChannelLoadArgs = {
  scope: HomePostsScope;
  signal: AbortSignal;
};

function toChannelData(channel: {
  _count?: { posts?: number };
  [key: string]: unknown;
}): ChannelData {
  const { _count, ...details } = channel;
  return serializeListValue({
    ...details,
    recentPostCount: _count?.posts ?? 0,
  }) as ChannelData;
}

export async function loadCuratedChannels({
  scope,
  signal,
}: ChannelLoadArgs): Promise<ChannelData[]> {
  signal.throwIfAborted();
  const channels = await prisma.channel.findMany({
    where: {
      ...discoverableChannelWhere,
      slug: { in: CURATED_CHANNELS.map((channel) => channel.slug) },
    },
    select: getChannelSelect(
      scope.viewerId ?? undefined,
      getNowUtc().subtract(7, 'day').toDate(),
    ),
  });
  signal.throwIfAborted();
  return CURATED_CHANNELS.flatMap(({ slug }) => {
    const channel = channels.find((item) => item.slug === slug);
    return channel ? [toChannelData(channel)] : [];
  });
}

export async function loadChannelDetail({
  scope,
  slug,
  signal,
}: ChannelLoadArgs & { slug: string }): Promise<ChannelData | null> {
  signal.throwIfAborted();
  const channel = await prisma.channel.findFirst({
    where: { ...discoverableChannelWhere, slug },
    select: getChannelSelect(
      scope.viewerId ?? undefined,
      getNowUtc().subtract(7, 'day').toDate(),
    ),
  });
  signal.throwIfAborted();
  return channel ? toChannelData(channel) : null;
}

export async function loadCuratedChannelHighlight({
  scope,
  slug,
  signal,
}: ChannelLoadArgs & { slug: CuratedChannelSlug }): Promise<ChannelHighlightPost | null> {
  signal.throwIfAborted();
  const result = await searchPostsList({
    userId: scope.viewerId ?? undefined,
    ...channelPostsFilter(slug, 'recommended'),
    limit: 1,
    signal,
  });
  signal.throwIfAborted();
  const post = toHomePostsPage(result).items[0];
  return post ? toChannelHighlightPost(post) : null;
}
