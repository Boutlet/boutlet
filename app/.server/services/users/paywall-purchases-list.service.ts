import { PostPaywallPurchaseStatus, type Prisma } from '@prisma/client';

import { prisma } from '~/.server/db/prisma/prisma';
import { parseCursor } from '~/.server/db/prisma/search/cursor';
import { searchPrisma } from '~/.server/db/prisma/search/search';
import { buildAccessibleConnectedPostWhere } from '~/.server/services/posts/utils/build-connected-post-where';
import { buildQuotePostPolicy } from '~/.server/services/posts/utils/build-quote-post-policy';

const PAGE_SIZE = 20;
const purchaseSelect = {
  id: true,
  createdAt: true,
  settledAt: true,
  network: true,
  tokenSymbol: true,
  priceDisplay: true,
  txHash: true,
  paywall: { select: { postId: true, scope: true, title: true } },
} as const satisfies Prisma.PostPaywallPurchaseSelect;

function validateCursor(cursor: string | null | undefined) {
  if (!cursor) return null;
  if (/^[A-Za-z0-9_-]{1,256}$/.test(cursor)) {
    try {
      const value = parseCursor<Record<string, unknown>>(cursor);
      if (
        value &&
        Object.keys(value).sort().join(',') === 'createdAt,id' &&
        typeof value.id === 'string' &&
        /^[A-Za-z0-9_-]{1,32}$/.test(value.id) &&
        value.createdAt instanceof Date &&
        Number.isFinite(value.createdAt.getTime())
      )
        return cursor;
    } catch {
      // Invalid input cannot become a database cursor.
    }
  }
  throw new Response('Invalid purchase history cursor', { status: 400 });
}

export async function searchPaywallPurchasesList({
  userId,
  cursor,
}: {
  userId: string;
  cursor?: string | null;
}) {
  if (!userId) throw new Response('Unauthorized', { status: 401 });
  const page = await searchPrisma(
    {
      findMany: (args: Prisma.PostPaywallPurchaseFindManyArgs) =>
        prisma.postPaywallPurchase.findMany({
          ...args,
          select: purchaseSelect,
        }),
    },
    {
      where: { userId, status: PostPaywallPurchaseStatus.COMPLETED },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      limit: PAGE_SIZE,
      cursor: validateCursor(cursor),
    },
  );
  if (!page.items.length) return { items: [], cursor: null };

  // A receipt stays in history even after access to its post changes.
  const postIds = [...new Set(page.items.map(({ paywall }) => paywall.postId))];
  const posts = await prisma.post.findMany({
    where: {
      ...buildAccessibleConnectedPostWhere(
        buildQuotePostPolicy({ userId, allowKnownLinks: true }),
      ),
      id: { in: postIds },
    },
    select: { id: true, title: true },
  });
  const postsById = new Map(posts.map((post) => [post.id, post]));

  return {
    cursor: page.cursor,
    items: page.items.map(
      ({
        id,
        createdAt,
        settledAt,
        network,
        tokenSymbol,
        priceDisplay,
        txHash,
        paywall,
      }) => {
        const post = postsById.get(paywall.postId);
        return {
          id,
          scope: paywall.scope,
          paywallTitle: post ? paywall.title : null,
          postTitle: post?.title ?? null,
          postId: post?.id ?? null,
          purchasedAt: (settledAt ?? createdAt).toISOString(),
          priceDisplay,
          tokenSymbol,
          network,
          txHash,
        };
      },
    ),
  };
}
