import type { Prisma } from '@prisma/client';

import type { HomePostsPage } from '~/lib/posts/home-posts.types';
import type { SidePanelRequest, SidePanelTopic } from '~/lib/side-panel/side-panel.types';

import { buildBlockedAuthorFilter } from '../posts/utils/build-blocked-author-filter';
import {
  buildAccessibleConnectedPostWhere,
  buildConnectedPostPolicy,
} from '../posts/utils/build-connected-post-where';
import { buildQuotePostPolicy } from '../posts/utils/build-quote-post-policy';

/** Sidebar discovery never promotes a private/link-only post, including to members. */
export function discoverableSidebarPostWhere(
  userId: string | undefined,
  now: Date,
): Prisma.PostWhereInput {
  return {
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    type: { in: ['NOTE', 'ARTICLE'] },
    deletedAt: null,
    publishedAt: { not: null, lte: now },
    author: { isActive: true, deletedAt: null },
    AND: [
      buildBlockedAuthorFilter(userId),
      buildAccessibleConnectedPostWhere(buildQuotePostPolicy({ userId, now })),
    ],
    OR: [
      { channelId: null },
      {
        channel: {
          status: 'ACTIVE',
          visibility: { in: ['PUBLIC', 'SYSTEM'] },
          linkOnly: false,
          deletedAt: null,
        },
      },
    ],
  };
}

/** Existing public Bounty publication rules, with recruitment windows enforced. */
export function openSidebarBountyWhere(now: Date): Prisma.BountyWhereInput {
  return {
    status: 'OPEN',
    opensAt: { lte: now },
    submissionsCloseAt: { gt: now },
    activePolicyVersion: {
      publishedAt: { not: null, lte: now },
      seasonPolicyVersion: { publishedAt: { not: null, lte: now } },
    },
    seasonBout: {
      status: 'ACTIVE',
      season: { status: 'ACTIVE', startsAt: { lte: now }, submissionsEndAt: { gt: now } },
    },
  };
}

/** Open free participation is also discoverable; a closed funded round is not an open recruitment. */
export function sidebarRecruitmentWhere(
  userId: string | undefined,
  now: Date,
): Prisma.PostWhereInput {
  const policy = buildConnectedPostPolicy({ userId, now });
  const announcedBounty = {
    status: { in: ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED', 'CANCELED'] },
    opensAt: { lte: now },
    activePolicyVersion: { publishedAt: { not: null, lte: now } },
  } satisfies Prisma.BountyWhereInput;
  const openBounty = openSidebarBountyWhere(now);
  return {
    AND: [
      buildAccessibleConnectedPostWhere(policy),
      {
        OR: [
          {
            boutRoot: {
              is: {
                status: 'OPEN',
                OR: [
                  {
                    seasons: {
                      some: { bounties: { some: { ...openBounty, missionId: null } } },
                    },
                  },
                  {
                    seasons: {
                      none: {
                        bounties: { some: { ...announcedBounty, missionId: null } },
                      },
                    },
                  },
                ],
              },
            },
          },
          {
            mission: {
              is: {
                status: 'OPEN',
                bout: { status: 'OPEN' },
                OR: [
                  { bounties: { some: openBounty } },
                  { bounties: { none: announcedBounty } },
                ],
              },
            },
          },
        ],
      },
    ],
  };
}

export { visibleSidebarAuthorWhere } from '../posts/utils/build-visible-post-author-filter';

export function nonEmptySidebarPage(
  page: HomePostsPage | null,
  limit = 3,
): HomePostsPage | null {
  if (!page?.items.length) return null;
  return { ...page, items: page.items.slice(0, limit), nextCursor: null };
}

/** Categories/tags come only from the already access-filtered candidate posts. */
export function selectSidebarTopics(
  posts: Array<{ categories: string[]; tags: string[] }>,
  limit = 6,
): SidePanelTopic[] {
  const counts = new Map<string, { topic: SidePanelTopic; count: number }>();
  for (const post of posts) {
    const seen = new Set<string>();
    for (const kind of ['category', 'tag'] as const) {
      for (const raw of kind === 'category' ? post.categories : post.tags) {
        const value = raw.trim().replace(/^#+/, '').trim();
        if (!value || value.length > 80 || /[\p{Cc}\p{Cf}]/u.test(value)) continue;
        const key = value.toLocaleLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const item = counts.get(key);
        counts.set(key, {
          topic: item?.topic ?? { value, kind },
          count: (item?.count ?? 0) + 1,
        });
      }
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.topic.value.localeCompare(b.topic.value))
    .slice(0, limit)
    .map(({ topic }) => topic);
}

export function parseSidePanelRequest(params: URLSearchParams): SidePanelRequest | null {
  const context = params.get('context') ?? 'default';
  if (!['default', 'post', 'explore', 'channel', 'market'].includes(context)) return null;
  const postId = params.get('postId') || undefined;
  const channelId = params.get('channelId') || undefined;
  const symbol = params.get('symbol')?.trim().toUpperCase() || undefined;
  if (
    (postId && !/^[a-zA-Z0-9_-]{1,32}$/.test(postId)) ||
    (channelId && !/^[a-zA-Z0-9_-]{1,32}$/.test(channelId)) ||
    (symbol && !/^[A-Z0-9][A-Z0-9._:-]{0,31}$/.test(symbol)) ||
    (context === 'post' && !postId) ||
    (context !== 'post' && postId) ||
    (context !== 'channel' && channelId) ||
    (context !== 'market' && symbol)
  )
    return null;
  return {
    context: context as SidePanelRequest['context'],
    ...(postId ? { postId } : {}),
    ...(channelId ? { channelId } : {}),
    ...(symbol ? { symbol } : {}),
  };
}
