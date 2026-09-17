import { ChannelStatus, ChannelVisibility } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import {
  serializeListValue,
  toHomePostsPage,
} from '~/.server/services/posts/home-posts.dto';
import { searchPostsList } from '~/.server/services/posts/posts-list.service';
import type { ChannelData } from '~/common/types/data.types';
import {
  CURATED_CHANNEL_POST_LIMIT,
  CURATED_CHANNELS,
  type CuratedChannelSlug,
} from '~/lib/channels/curated-channels';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';

import { getChannelSelect } from './channel.service';

export async function loadCuratedChannels({
  scope,
  signal,
}: {
  scope: HomePostsScope;
  signal: AbortSignal;
}): Promise<ChannelData[]> {
  signal.throwIfAborted();
  const channels = await prisma.channel.findMany({
    where: {
      slug: { in: CURATED_CHANNELS.map((channel) => channel.slug) },
      status: ChannelStatus.ACTIVE,
      visibility: { in: [ChannelVisibility.PUBLIC, ChannelVisibility.SYSTEM] },
      deletedAt: null,
      linkOnly: false,
    },
    select: getChannelSelect(scope.viewerId ?? undefined),
  });
  signal.throwIfAborted();
  const ordered = CURATED_CHANNELS.flatMap(({ slug }) => {
    const channel = channels.find((item) => item.slug === slug);
    if (!channel) return [];
    const { _count, ...details } = channel;
    return [{ ...details, recentPostCount: _count?.posts ?? 0 }];
  });
  return serializeListValue(ordered) as ChannelData[];
}

export async function loadCuratedChannelPosts({
  scope,
  slug,
  signal,
}: {
  scope: HomePostsScope;
  slug: CuratedChannelSlug;
  signal: AbortSignal;
}): Promise<HomePostsPage> {
  signal.throwIfAborted();
  const result = await searchPostsList({
    userId: scope.viewerId ?? undefined,
    channelSlug: slug,
    excludeBlockedUsers: true,
    orderBy: 'engagement-desc',
    recentDays: 7,
    limit: CURATED_CHANNEL_POST_LIMIT,
    signal,
  });
  signal.throwIfAborted();
  return { ...toHomePostsPage(result), nextCursor: null };
}
