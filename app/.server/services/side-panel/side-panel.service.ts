import type { Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import type { ChannelData } from '~/common/types/data.types';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import type {
  SidePanelChannel,
  SidePanelData,
  SidePanelRequest,
  SidePanelSeason,
} from '~/lib/side-panel/side-panel.types';

import { loadCuratedChannels } from '../channels/curated-channels.service';
import { toHomePostsPage } from '../posts/home-posts.dto';
import { searchPostsList } from '../posts/posts-list.service';
import { buildAccessibleConnectedPostWhere } from '../posts/utils/build-connected-post-where';
import { publicQuoteMediaUrl } from '../posts/utils/build-post-bout-context';
import { buildQuotePostPolicy } from '../posts/utils/build-quote-post-policy';
import { readPostDetailRewardInfo } from '../posts/utils/read-post-detail-reward-info';
import {
  discoverableSidebarPostWhere,
  nonEmptySidebarPage,
  selectSidebarTopics,
  sidebarRecruitmentWhere,
  visibleSidebarAuthorWhere,
} from './side-panel-policy';

function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function localizedField(
  original: string | null,
  i18n: unknown,
  field: string,
  language: string,
): string | null {
  const value = record(record(i18n)?.[field])?.[language];
  return typeof value === 'string' && value.trim() ? value.trim() : original;
}

export function sidebarChannel(channel: ChannelData, language: string): SidePanelChannel {
  const cache = record(channel.currentAvatar?.renderCache);
  const derivatives = record(cache?.derivatives);
  const avatarUrl =
    cache?.nsfwStatus === 'BLOCKED' || cache?.blockedReason === 'NSFW'
      ? null
      : (publicQuoteMediaUrl(record(derivatives?.md)?.url) ??
        publicQuoteMediaUrl(record(cache?.original)?.url));
  return {
    id: channel.id,
    slug: channel.slug,
    name: localizedField(channel.name, channel.i18n, 'name', language) ?? channel.name,
    description: localizedField(
      channel.shortDescription,
      channel.i18n,
      'shortDescription',
      language,
    ),
    avatarUrl,
    memberCount: channel.memberCount,
  };
}

export async function loadSidePanelData({
  scope,
  request,
  signal,
  now = new Date(),
  reportError = () => undefined,
}: {
  scope: HomePostsScope;
  request: SidePanelRequest;
  signal: AbortSignal;
  now?: Date;
  reportError?: (error: unknown, section: string) => void | Promise<void>;
}): Promise<SidePanelData> {
  signal.throwIfAborted();
  const userId = scope.viewerId ?? undefined;
  const discoverable = discoverableSidebarPostWhere(userId, now);
  const accessible = buildAccessibleConnectedPostWhere(
    buildQuotePostPolicy({ userId, now }),
  );
  const recent = {
    publishedAt: { gte: new Date(now.getTime() - 7 * 86_400_000), lte: now },
  } satisfies Prisma.PostWhereInput;
  const result: SidePanelData = {
    scope,
    context: request.context,
    season: null,
    source: null,
    parent: null,
    recruitments: null,
    signals: null,
    missions: null,
    connections: null,
    stories: null,
    authors: null,
    topics: [],
    channels: [],
  };
  const partial = async <T>(
    section: string,
    load: () => Promise<T>,
  ): Promise<T | null> => {
    try {
      const data = await load();
      signal.throwIfAborted();
      return data;
    } catch (error) {
      signal.throwIfAborted();
      await reportError(error, section);
      return null;
    }
  };
  const page = async (
    where: Prisma.PostWhereInput,
    limit = 3,
    extra: Partial<Parameters<typeof searchPostsList>[0]> = {},
  ) => {
    signal.throwIfAborted();
    const data = await searchPostsList({
      userId,
      excludeBlockedUsers: true,
      orderBy: 'desc',
      limit,
      signal,
      ...extra,
      additionalWhere: where,
    });
    signal.throwIfAborted();
    return nonEmptySidebarPage(toHomePostsPage(data), limit);
  };
  const rewardPage = async (data: HomePostsPage | null) => {
    if (!data) return null;
    const post = data.items[0];
    if (post.boutContext)
      post.boutContext = {
        ...post.boutContext,
        rewardInfo: await readPostDetailRewardInfo(prisma, post.boutContext, now),
      };
    signal.throwIfAborted();
    return data;
  };
  const channels = async () =>
    (await loadCuratedChannels({ scope, signal }))
      .sort(
        (a, b) => b.recentPostCount - a.recentPostCount || b.memberCount - a.memberCount,
      )
      .slice(0, 2)
      .map((channel) => sidebarChannel(channel, scope.language));
  const topics = async (where: Prisma.PostWhereInput) => {
    const posts = await prisma.post.findMany({
      where,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      take: 80,
      select: { categories: true, tags: true },
    });
    signal.throwIfAborted();
    return selectSidebarTopics(posts);
  };
  const authors = async (where: Prisma.PostWhereInput, channelId?: string) => {
    const authorWhere: Prisma.PostWhereInput = {
      AND: [where, recent, visibleSidebarAuthorWhere()],
    };
    const posts = await prisma.post.findMany({
      where: authorWhere,
      orderBy: [{ publishedAt: 'desc' }, { id: 'asc' }],
      distinct: ['authorId'],
      take: 3,
      select: { id: true },
    });
    signal.throwIfAborted();
    return posts.length
      ? page(
          { AND: [authorWhere, { id: { in: posts.map(({ id }) => id) } }] },
          3,
          channelId ? { channelId } : {},
        )
      : null;
  };
  const season = async (): Promise<SidePanelSeason | null> => {
    const value = await prisma.season.findFirst({
      where: {
        status: { in: ['ACTIVE', 'REVIEWING', 'FINALIZED', 'ARCHIVED'] },
        startsAt: { lte: now },
        policies: { some: { publishedAt: { not: null, lte: now } } },
      },
      orderBy: [{ ordinal: 'desc' }],
      select: {
        id: true,
        ordinal: true,
        title: true,
        description: true,
        i18n: true,
        status: true,
        startsAt: true,
        submissionsEndAt: true,
        reviewsEndAt: true,
        policies: {
          where: { publishedAt: { not: null, lte: now } },
          orderBy: { version: 'desc' },
          take: 1,
          select: { termsText: true, i18n: true },
        },
      },
    });
    signal.throwIfAborted();
    if (!value) return null;
    return {
      id: value.id,
      ordinal: value.ordinal,
      title:
        localizedField(value.title, value.i18n, 'title', scope.language) ?? value.title,
      description: localizedField(
        value.description,
        value.i18n,
        'description',
        scope.language,
      ),
      status: value.status as SidePanelSeason['status'],
      startsAt: value.startsAt.toISOString(),
      submissionsEndAt: value.submissionsEndAt.toISOString(),
      reviewsEndAt: value.reviewsEndAt.toISOString(),
      termsText: localizedField(
        value.policies[0]?.termsText ?? null,
        value.policies[0]?.i18n,
        'termsText',
        scope.language,
      ),
    };
  };

  if (request.context === 'default') {
    [result.season, result.recruitments] = await Promise.all([
      partial('season', season),
      partial('recruitments', () => page(sidebarRecruitmentWhere(userId, now), 2)),
    ]);
  } else if (request.context === 'explore') {
    const [values, recommendations] = await Promise.all([
      partial('topics', () => topics({ AND: [discoverable, recent] })),
      partial('channels', channels),
    ]);
    result.topics = values ?? [];
    result.channels = recommendations ?? [];
  } else if (request.context === 'channel') {
    // Exact-channel requests still pass the normal channel membership gate during hydration.
    const channelWhere: Prisma.PostWhereInput = request.channelId
      ? { channelId: request.channelId }
      : { channelId: { not: null } };
    [result.recruitments, result.authors] = await Promise.all([
      partial('recruitments', () =>
        page(
          { AND: [sidebarRecruitmentWhere(userId, now), channelWhere] },
          2,
          request.channelId ? { channelId: request.channelId } : {},
        ),
      ),
      partial('authors', () =>
        authors(
          { AND: [request.channelId ? accessible : discoverable, channelWhere] },
          request.channelId,
        ),
      ),
    ]);
    if (!request.channelId) result.channels = (await partial('channels', channels)) ?? [];
  } else if (request.context === 'market') {
    const assetWhere: Prisma.PostWhereInput = request.symbol
      ? { relatedAssets: { has: request.symbol } }
      : { NOT: { relatedAssets: { isEmpty: true } } };
    const extra = request.symbol ? { relatedAssets: [request.symbol] } : {};
    const observationWhere: Prisma.PostWhereInput = {
      boutRoot: { is: null },
      mission: { is: null },
    };
    [result.recruitments, result.stories] = await Promise.all([
      partial('recruitments', () =>
        page({ AND: [sidebarRecruitmentWhere(userId, now), assetWhere] }, 2, extra),
      ),
      partial('stories', () =>
        page({ AND: [discoverable, assetWhere, recent, observationWhere] }, 3, extra),
      ),
    ]);
    result.topics =
      (await partial('topics', () =>
        topics({ AND: [discoverable, assetWhere, recent] }),
      )) ?? [];
  } else if (request.context === 'post' && request.postId) {
    // Hydrate the current post before following any relationship; identifiers alone never grant access.
    result.source = await partial('source', async () =>
      rewardPage(await page({ AND: [accessible, { id: request.postId }] }, 1)),
    );
    const source = result.source?.items[0];
    if (!source) return result;
    const context = source.boutContext;
    const role = context?.role;
    const parentId =
      role === 'SIGNAL'
        ? (context.mission?.post?.id ?? context.topic.post?.id)
        : role === 'MISSION'
          ? context.topic.post?.id
          : null;
    const connected = (
      postId: string,
      type: 'signal' | 'mission' | 'quote',
      excludeId?: string,
    ) =>
      page({ AND: [accessible, ...(excludeId ? [{ id: { not: excludeId } }] : [])] }, 3, {
        connectedToPostId: postId,
        connectedPostType: type,
      });
    const tasks: Array<Promise<void>> = [];
    if (parentId)
      tasks.push(
        partial('parent', async () =>
          rewardPage(await page({ AND: [accessible, { id: parentId }] }, 1)),
        ).then((value) => {
          result.parent = value;
        }),
      );
    if (role === 'BOUT' || role === 'MISSION')
      tasks.push(
        partial('signals', () => connected(source.id, 'signal')).then((value) => {
          result.signals = value;
        }),
      );
    if (role === 'BOUT')
      tasks.push(
        partial('missions', () => connected(source.id, 'mission')).then((value) => {
          result.missions = value;
        }),
      );
    if (role === 'SIGNAL' && parentId)
      tasks.push(
        partial('signals', () => connected(parentId, 'signal', source.id)).then(
          (value) => {
            result.signals = value;
          },
        ),
      );
    if (!role || role === 'SIGNAL')
      tasks.push(
        partial('connections', () => connected(source.id, 'quote')).then((value) => {
          result.connections = value;
        }),
      );
    await Promise.all(tasks);
  }
  signal.throwIfAborted();
  return result;
}
