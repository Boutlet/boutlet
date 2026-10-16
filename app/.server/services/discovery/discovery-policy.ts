import type { Prisma } from '@prisma/client';

import { buildBlockedAuthorFilter } from '../posts/utils/build-blocked-author-filter';
import type { ConnectedPostPolicy } from '../posts/utils/build-connected-post-where';
import {
  buildAccessibleConnectedPostWhere,
  buildDirectConnectedPostWhere,
} from '../posts/utils/build-connected-post-where';
import { buildQuotePostPolicy } from '../posts/utils/build-quote-post-policy';
import { readConnectedPostTarget } from '../posts/utils/read-connected-post-target';
import type { DiscoveryPostsArgs } from './discovery.types';

export function openDiscoveryBountyWhere(now: Date): Prisma.BountyWhereInput {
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
export function discoveryRecruitmentWhere(
  now: Date,
  rewardOnly = false,
): Prisma.PostWhereInput {
  const announced = {
    status: { in: ['OPEN', 'REVIEWING', 'FINALIZING', 'FINALIZED', 'CANCELED'] },
    opensAt: { lte: now },
    activePolicyVersion: { publishedAt: { not: null, lte: now } },
  } satisfies Prisma.BountyWhereInput;
  const open = openDiscoveryBountyWhere(now);
  return {
    OR: [
      {
        boutRoot: {
          is: {
            status: 'OPEN',
            OR: [
              { seasons: { some: { bounties: { some: { ...open, missionId: null } } } } },
              ...(!rewardOnly
                ? [
                    {
                      seasons: {
                        none: { bounties: { some: { ...announced, missionId: null } } },
                      },
                    },
                  ]
                : []),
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
              { bounties: { some: open } },
              ...(!rewardOnly ? [{ bounties: { none: announced } }] : []),
            ],
          },
        },
      },
    ],
  };
}

export async function discoveryAccessWhere(
  args: DiscoveryPostsArgs & { allowAccessibleSource?: boolean },
  reader: Parameters<typeof readConnectedPostTarget>[0],
  accessibleChannelIds: string[],
) {
  const now = new Date();
  const policy: ConnectedPostPolicy = buildQuotePostPolicy({
    userId: args.userId,
    accessibleChannelIds,
    now,
  });
  if (
    args.allowAccessibleSource ||
    ['home', 'channel', 'search'].includes(args.surface)
  ) {
    policy.accessiblePostWhere = {
      OR: [
        policy.accessiblePostWhere,
        ...(args.userId
          ? [
              {
                status: 'PUBLISHED',
                publishedAt: { not: null, lte: now },
                deletedAt: null,
                visibility: 'PRIVATE',
                document: { isNot: null },
                author: { isActive: true, deletedAt: null },
                channel: {
                  status: 'ACTIVE',
                  deletedAt: null,
                  linkOnly: false,
                  visibility: { in: ['PUBLIC', 'SYSTEM'] },
                },
                AND: [
                  buildBlockedAuthorFilter(args.userId),
                  {
                    OR: [
                      { authorId: args.userId },
                      { channelId: { in: accessibleChannelIds } },
                    ],
                  },
                ],
              } satisfies Prisma.PostWhereInput,
            ]
          : []),
      ],
    };
  }
  const and: Prisma.PostWhereInput[] = [buildAccessibleConnectedPostWhere(policy)];
  if (args.recentDays)
    and.push({
      publishedAt: {
        gte: new Date(now.getTime() - args.recentDays * 86400000),
        lte: now,
      },
    });
  if (
    !args.allowAccessibleSource &&
    !['home', 'channel', 'search'].includes(args.surface)
  ) {
    and.push({
      visibility: 'PUBLIC',
      OR: [
        { channelId: null },
        { channel: { visibility: { in: ['PUBLIC', 'SYSTEM'] }, linkOnly: false } },
      ],
    });
  }
  const type = args.type ?? 'all';
  if (type === 'post')
    and.push({ boutRoot: { is: null }, mission: { is: null }, signal: { is: null } });
  if (type === 'stories') and.push({ boutRoot: { is: null }, mission: { is: null } });
  if (type === 'recruitment')
    and.push({
      signal: { is: null },
      OR: [{ boutRoot: { isNot: null } }, { mission: { isNot: null } }],
    });
  if (type === 'signal') and.push({ signal: { isNot: null } });
  if (args.openOnly || args.rewardOnly)
    and.push(discoveryRecruitmentWhere(now, args.rewardOnly));
  if (args.channelId) and.push({ channelId: args.channelId });
  if (args.channelSlug) and.push({ channel: { slug: args.channelSlug } });
  if (args.channelSlugs?.length)
    and.push({ channel: { slug: { in: args.channelSlugs } } });
  if (args.authorId) and.push({ authorId: args.authorId });
  if (args.excludeIds?.length) and.push({ id: { notIn: args.excludeIds } });
  if (args.excludeAuthorIds?.length)
    and.push({
      OR: [{ authorId: null }, { authorId: { notIn: args.excludeAuthorIds } }],
    });
  // Recheck live author identity even when candidate IDs came from a cached snapshot.
  if (args.surface === 'sidebar' || args.excludeOfficialPosts)
    and.push({ author: { isNot: { handle: 'boutlet' } } });
  if (args.requireReaction) and.push({ reactionCount: { gt: 0 } });
  if (args.requireVisibleAuthor || args.distinctAuthors)
    and.push({
      authorId: { not: null },
      AND: [
        {
          OR: [
            { boutRoot: { is: null } },
            { boutRoot: { is: { publicationOrigin: 'USER_CREATED' } } },
          ],
        },
        {
          OR: [
            { mission: { is: null } },
            { mission: { is: { publicationOrigin: 'USER_CREATED' } } },
          ],
        },
      ],
    });
  if (args.connectedToPostId) {
    const target = await readConnectedPostTarget(reader, args.connectedToPostId, policy);
    if (!target) and.push({ id: '__unavailable__' });
    else and.push(buildDirectConnectedPostWhere(target, policy, args.connectedPostType));
  }
  return { type: { in: ['NOTE', 'ARTICLE'] }, AND: and } satisfies Prisma.PostWhereInput;
}
