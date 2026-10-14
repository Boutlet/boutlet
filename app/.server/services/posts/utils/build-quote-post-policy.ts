import type { Prisma } from '@prisma/client';

import { buildBlockedAuthorFilter } from './build-blocked-author-filter';
import { buildConnectedPostPolicy } from './build-connected-post-where';

/** Quote eligibility grants access to public metadata, never to a paywall body.
 * Private channel previews are revalidated against the current viewer's membership.
 */
export function buildQuotePostPolicy(
  args: Parameters<typeof buildConnectedPostPolicy>[0] = {},
) {
  const policy = buildConnectedPostPolicy(args);
  const activeChannel = {
    status: 'ACTIVE' as const,
    linkOnly: false,
    deletedAt: null,
  };
  return {
    ...policy,
    accessiblePostWhere: {
      status: 'PUBLISHED',
      publishedAt: { not: null, lte: args.now ?? new Date() },
      deletedAt: null,
      document: { isNot: null },
      author: { isActive: true, deletedAt: null },
      AND: [
        buildBlockedAuthorFilter(args.userId),
        {
          OR: [
            {
              visibility: 'PUBLIC',
              OR: [
                { channelId: null },
                {
                  channel: { ...activeChannel, visibility: { in: ['PUBLIC', 'SYSTEM'] } },
                },
              ],
            },
            ...(args.userId
              ? [
                  {
                    visibility: { in: ['PUBLIC', 'PRIVATE'] },
                    channel: { ...activeChannel, visibility: 'PRIVATE' },
                    OR: [
                      { authorId: args.userId },
                      {
                        channel: {
                          members: { some: { userId: args.userId, status: 'ACTIVE' } },
                        },
                      },
                    ],
                  } satisfies Prisma.PostWhereInput,
                ]
              : []),
          ],
        },
      ],
    } satisfies Prisma.PostWhereInput,
  };
}
