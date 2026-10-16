import { prisma } from '~/.server/db/prisma/prisma';
import type { ChannelData } from '~/common/types/data.types';
import type { HomePostsPage, HomePostsScope } from '~/lib/posts/home-posts.types';
import {
  SIDE_PANEL_ISSUES_LIMIT,
  SIDE_PANEL_RECRUITMENTS_LIMIT,
} from '~/lib/posts/post-side-panel';
import type {
  SidePanelChannel,
  SidePanelData,
  SidePanelRequest,
} from '~/lib/side-panel/side-panel.types';

import { loadCuratedChannels } from '../channels/curated-channels.service';
import {
  hydrateDiscoveryPostIds,
  searchDiscoveryPosts,
} from '../discovery/discovery-posts.service';
import { toHomePostsPage } from '../posts/home-posts.dto';
import { publicQuoteMediaUrl } from '../posts/utils/build-post-bout-context';
import { readPostDetailRewardInfo } from '../posts/utils/read-post-detail-reward-info';
import { nonEmptySidebarPage, selectSidebarTopics } from './side-panel-policy';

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
    query: Omit<Parameters<typeof searchDiscoveryPosts>[0], 'userId' | 'signal'>,
  ) => {
    signal.throwIfAborted();
    const data = await searchDiscoveryPosts({
      surface: 'sidebar',
      sort: 'recommended',
      limit: 3,
      summary: true,
      ...query,
      excludeOfficialPosts: true,
      userId,
      signal,
    });
    signal.throwIfAborted();
    return nonEmptySidebarPage(toHomePostsPage(data), query.limit ?? 3);
  };
  const byId = async (postId: string) => {
    const data = await hydrateDiscoveryPostIds([postId], {
      surface: 'sidebar',
      userId,
      summary: true,
      allowAccessibleSource: true,
      signal,
    });
    return nonEmptySidebarPage(toHomePostsPage(data), 1);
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
  const topics = async (
    query: Partial<Parameters<typeof searchDiscoveryPosts>[0]> = {},
  ) => {
    // Reuse the shared candidate cache, then derive labels only from access-checked posts.
    const candidates = await page({
      surface: 'sidebar',
      sort: 'latest',
      recentDays: 7,
      limit: 80,
      metadataOnly: true,
      ...query,
    });
    return selectSidebarTopics(candidates?.items ?? []);
  };
  const authors = (channelId?: string) =>
    page({
      surface: channelId ? 'channel' : 'sidebar',
      channelId,
      recentDays: 7,
      distinctAuthors: true,
      requireVisibleAuthor: true,
      limit: 3,
    });
  if (request.context === 'default') {
    [result.recruitments, result.stories] = await Promise.all([
      partial('recruitments', () =>
        page({
          surface: 'sidebar',
          type: 'recruitment',
          openOnly: true,
          limit: SIDE_PANEL_RECRUITMENTS_LIMIT,
        }),
      ),
      partial('issues', () =>
        page({
          surface: 'sidebar',
          type: 'stories',
          limit: SIDE_PANEL_ISSUES_LIMIT,
        }),
      ),
    ]);
  } else if (request.context === 'explore') {
    result.topics = (await partial('topics', () => topics())) ?? [];
  } else if (request.context === 'channel') {
    [result.recruitments, result.authors] = await Promise.all([
      partial('recruitments', () =>
        page({
          surface: request.channelId ? 'channel' : 'sidebar',
          channelId: request.channelId,
          type: 'recruitment',
          openOnly: true,
          limit: 2,
        }),
      ),
      partial('authors', () => authors(request.channelId)),
    ]);
    if (!request.channelId) result.channels = (await partial('channels', channels)) ?? [];
  } else if (request.context === 'market') {
    const assets = request.symbol
      ? { relatedAssets: [request.symbol] }
      : { hasAssets: true };
    [result.recruitments, result.stories, result.topics] = await Promise.all([
      partial('recruitments', () =>
        page({
          surface: 'sidebar',
          ...assets,
          type: 'recruitment',
          openOnly: true,
          limit: 2,
        }),
      ),
      partial('stories', () =>
        page({
          surface: 'sidebar',
          ...assets,
          type: 'stories',
          recentDays: 7,
          limit: 3,
        }),
      ),
      partial('topics', () => topics(assets)).then((value) => value ?? []),
    ]);
  } else if (request.context === 'post' && request.postId) {
    // Hydrate the current post before following any relationship; identifiers alone never grant access.
    result.source = await partial('source', async () =>
      rewardPage(await byId(request.postId!)),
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
      page({
        surface: 'sidebar',
        sort: 'latest',
        limit: 3,
        connectedToPostId: postId,
        connectedPostType: type,
        excludeIds: excludeId ? [excludeId] : undefined,
      });
    const tasks: Array<Promise<void>> = [];
    if (parentId)
      tasks.push(
        partial('parent', async () => rewardPage(await byId(parentId))).then((value) => {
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
