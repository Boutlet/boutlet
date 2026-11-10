import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

import { parseCursor, toCursor } from '../../db/prisma/search/cursor';
import { searchPrisma } from '../../db/prisma/search/search';

const createdAt = new Date('2026-10-01T01:00:00Z');
const settledAt = new Date('2026-10-01T02:00:00Z');

function fixture() {
  const queryCalls: Array<Record<string, any>> = [];
  const postCalls: Array<Record<string, any>> = [];
  const purchases = Array.from({ length: 21 }, (_, index) => ({
    id: `purchase-${String(index).padStart(2, '0')}`,
    createdAt,
    settledAt: index === 0 ? settledAt : null,
    network: 'giwa-sepolia',
    tokenSymbol: 'tUSDC',
    priceDisplay: '1.125',
    txHash: index === 0 ? '0x123' : null,
    payerAddress: 'omit',
    nonce: 'omit',
    paywall: {
      postId: index === 0 ? 'open-post' : 'restricted-post',
      scope: index === 0 ? 'BLOCK' : 'POST',
      title: 'Section title',
      structure: 'omit',
    },
  }));
  const source = readFileSync(
    new URL('./paywall-purchases-list.service.ts', import.meta.url),
    'utf8',
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const module = {
    exports: {} as typeof import('./paywall-purchases-list.service'),
  };
  const mocks: Record<string, unknown> = {
    '@prisma/client': { PostPaywallPurchaseStatus: { COMPLETED: 'COMPLETED' } },
    '~/.server/db/prisma/search/cursor': { parseCursor },
    '~/.server/db/prisma/search/search': { searchPrisma },
    '~/.server/db/prisma/prisma': {
      prisma: {
        postPaywallPurchase: {
          findMany: async (args: Record<string, any>) => {
            queryCalls.push(args);
            return args.where.AND ? purchases.slice(20) : purchases;
          },
        },
        post: {
          findMany: async (args: Record<string, any>) => {
            postCalls.push(args);
            return [{ id: 'open-post', title: 'Post title' }];
          },
        },
      },
    },
    '~/.server/services/posts/utils/build-connected-post-where': {
      buildAccessibleConnectedPostWhere: (policy: unknown) => ({
        AND: [policy],
      }),
    },
    '~/.server/services/posts/utils/build-quote-post-policy': {
      buildQuotePostPolicy: (args: unknown) => args,
    },
  };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(Object.hasOwn(mocks, name), `Unexpected dependency: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return {
    search: module.exports.searchPaywallPurchasesList,
    queryCalls,
    postCalls,
  };
}

it('returns completed receipts for only the viewer with stable bounded pagination', async () => {
  const { search, queryCalls, postCalls } = fixture();
  const first = await search({ userId: 'viewer' });
  const [query] = queryCalls;
  assert.deepEqual(query.where, { userId: 'viewer', status: 'COMPLETED' });
  assert.deepEqual(query.orderBy, [{ createdAt: 'desc' }, { id: 'asc' }]);
  assert.equal(query.take, 21);
  assert.ok(first.cursor);
  assert.deepEqual(parseCursor(first.cursor), { createdAt, id: 'purchase-19' });
  assert.equal(first.items.length, 20);
  assert.deepEqual(first.items[0], {
    id: 'purchase-00',
    scope: 'BLOCK',
    paywallTitle: 'Section title',
    postTitle: 'Post title',
    postId: 'open-post',
    purchasedAt: settledAt.toISOString(),
    priceDisplay: '1.125',
    tokenSymbol: 'tUSDC',
    network: 'giwa-sepolia',
    txHash: '0x123',
  });
  assert.deepEqual(postCalls[0], {
    where: {
      AND: [{ userId: 'viewer', allowKnownLinks: true }],
      id: { in: ['open-post', 'restricted-post'] },
    },
    select: { id: true, title: true },
  });

  const second = await search({ userId: 'viewer', cursor: first.cursor });
  assert.deepEqual(queryCalls[1].where, {
    AND: [
      { userId: 'viewer', status: 'COMPLETED' },
      {
        OR: [
          { createdAt: { lt: createdAt } },
          { AND: [{ createdAt }, { id: { gt: 'purchase-19' } }] },
        ],
      },
    ],
  });
  assert.deepEqual(second, {
    items: [
      {
        id: 'purchase-20',
        scope: 'POST',
        paywallTitle: null,
        postTitle: null,
        postId: null,
        purchasedAt: createdAt.toISOString(),
        priceDisplay: '1.125',
        tokenSymbol: 'tUSDC',
        network: 'giwa-sepolia',
        txHash: null,
      },
    ],
    cursor: null,
  });
});

it('rejects missing viewers and malformed cursors before querying purchases', async () => {
  const { search, queryCalls } = fixture();
  await assert.rejects(
    search({ userId: '' }),
    (error: unknown) => error instanceof Response && error.status === 401,
  );
  for (const cursor of ['invalid', 'a'.repeat(257), toCursor({ createdAt, id: 1 })]) {
    await assert.rejects(
      search({ userId: 'viewer', cursor }),
      (error: unknown) => error instanceof Response && error.status === 400,
    );
  }
  assert.deepEqual(queryCalls, []);
});
