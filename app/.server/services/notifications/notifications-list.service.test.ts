import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it } from 'node:test';

import ts from 'typescript';

import { parseCursor, toCursor } from '../../db/prisma/search/cursor';
import { searchPrisma } from '../../db/prisma/search/search';
import { sanitizeNotificationTemplateData } from './notification-privacy';

/** Compile the real service with explicit mocks so no Prisma client/env/DB is loaded. */
function fixture(
  options: { actorUserId?: string; premium?: boolean; cursor?: string } = {},
) {
  const calls: string[] = [];
  const snapshotTime = new Date('2026-10-07T03:00:00.000Z');
  const rows = ['one', 'two', 'three'].map((id, index) => ({
    id,
    lastActivityAt: new Date(snapshotTime.getTime() - index - 1),
    bundleCount: 3,
    bundleVersion: 3,
    readVersion: 1,
    bundleWindowEndsAt: new Date(snapshotTime.getTime() + 300_000),
    ...(options.premium && index === 0
      ? {
          title: 'A mention',
          post: {
            accessMode: 'PREMIUM',
            title: 'Public title',
            previewText: 'secret-premium excerpt',
            thumbnailFile: { id: 'secret-premium cover' },
          },
          preview: 'secret-premium legacy preview',
          content: 'secret-premium legacy body',
          structure: { text: 'secret-premium legacy structure' },
          i18n: { preview: { ja: 'secret-premium translation' } },
          imageUrl: 'secret-premium legacy cover',
        }
      : { post: { accessMode: 'FREE', previewText: 'Free post preview' } }),
    templateData: {
      actor: { id: 'actor', email: 'private@example.test' },
      history: [{ actor: { email: 'other@example.test' } }],
      ...(options.premium && index === 0
        ? { post: { previewText: 'secret-premium template snapshot' } }
        : {}),
    },
  }));
  let query: any;
  const tx = {
    $executeRaw: async (parts: TemplateStringsArray, ...values: unknown[]) => {
      calls.push('lock');
      assert.ok(parts.join('?').includes('pg_advisory_xact_lock(hashtextextended('));
      assert.deepEqual(values, ['notification-recipient:viewer']);
    },
    $queryRaw: async (parts: TemplateStringsArray) => {
      calls.push('clock');
      assert.ok(parts.join('').includes('clock_timestamp()'));
      return [{ now: snapshotTime }];
    },
    notification: {
      findMany: async (args: any) => {
        calls.push('rows');
        query = args;
        assert.deepEqual(args.orderBy, [{ lastActivityAt: 'desc' }, { id: 'asc' }]);
        const scope = args.where.AND?.[0] ?? args.where;
        assert.equal(scope.recipientId, 'viewer');
        assert.equal(scope.inAppVisible, true);
        assert.equal(scope.status.not, 'ARCHIVED');
        assert.equal(args.take, 3);
        if (options.actorUserId) assert.equal(scope.actorUserId, options.actorUserId);
        for (const field of [
          'lastActivityAt',
          'bundleWindowEndsAt',
          'bundleVersion',
          'readVersion',
          'bundleCount',
        ])
          assert.equal(args.select[field], true);
        return rows;
      },
      count: async ({ where }: any) => {
        calls.push('count');
        assert.deepEqual(where, {
          recipientId: 'viewer',
          inAppVisible: true,
          status: 'UNREAD',
        });
        return 7;
      },
    },
  };
  const mocks: Record<string, any> = {
    '@prisma/client': { NotificationStatus: { UNREAD: 'UNREAD', ARCHIVED: 'ARCHIVED' } },
    '~/.server/db/prisma/prisma': {
      prisma: {
        $transaction: async (run: (transaction: any) => Promise<any>) => {
          calls.push('transaction');
          return run(tx);
        },
        notification: tx.notification,
      },
    },
    '~/.server/db/prisma/search/cursor': { parseCursor, toCursor },
    '~/.server/db/prisma/search/search': { searchPrisma },
    '~/.server/services/files/nsfw-response.service': {
      sanitizeNsfwPayload: (value: unknown) => {
        calls.push('sanitize');
        return value;
      },
    },
    '../channels/channel-events.service': { channelEventPreviewSelect: {} },
    '../channels/channel-requests.service': { channelRequestPreviewSelect: {} },
    '../channels/channels.service': { channelPreviewSelect: {} },
    '../comments/comments-list.service': { commentPreviewSelect: {} },
    '../posts/posts-list.service': { postPreviewSelect: {} },
    '../users/user.service': { userPreviewSelect: {} },
    './notification-privacy': { sanitizeNotificationTemplateData },
  };
  const { outputText } = ts.transpileModule(
    readFileSync(new URL('./notifications-list.service.ts', import.meta.url), 'utf8'),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  );
  const module = { exports: {} as typeof import('./notifications-list.service') };
  new Function('require', 'module', 'exports', outputText)(
    (name: string) => {
      assert.ok(name in mocks, `Unmocked import: ${name}`);
      return mocks[name];
    },
    module,
    module.exports,
  );
  return { api: module.exports, calls, snapshotTime, options, getQuery: () => query };
}

it('SSR rows, authoritative count and DB snapshot share the recipient transaction lock', async () => {
  const f = fixture();
  const result = await f.api.searchNotificationsList({ recipientId: 'viewer', limit: 2 });
  assert.deepEqual(f.calls, [
    'transaction',
    'lock',
    'clock',
    'rows',
    'count',
    'sanitize',
  ]);
  assert.equal(result.items.length, 2);
  assert.equal(result.unreadCount, 7);
  assert.equal(result.snapshotAsOf, f.snapshotTime.toISOString());
  assert.equal(result.items[0].bundleVersion, 3);
  assert.equal(result.items[0].readVersion, 1);
  assert.ok(!JSON.stringify(result).includes('@example.test'));
  assert.deepEqual(parseCursor(result.cursor), {
    id: 'two',
    lastActivityAt: new Date(f.snapshotTime.getTime() - 2),
  });
});

it('legacy createdAt cursors are normalized to activity keysets without offsets', async () => {
  const f = fixture();
  const cursorTime = new Date(f.snapshotTime.getTime() - 20);
  await f.api.searchNotificationsList({
    recipientId: 'viewer',
    limit: 2,
    cursor: toCursor({ createdAt: cursorTime, id: 'previous' }),
  });
  assert.deepEqual(f.getQuery().where.AND[1], {
    OR: [
      { lastActivityAt: { lt: cursorTime } },
      { AND: [{ lastActivityAt: cursorTime }, { id: { gt: 'previous' } }] },
    ],
  });
  assert.equal(f.getQuery().skip, undefined);
  assert.equal(f.getQuery().cursor, undefined);
});

it('actor filtering affects rows while the authoritative badge count remains viewer-wide', async () => {
  const f = fixture({ actorUserId: 'actor' });
  const result = await f.api.searchNotificationsList({
    recipientId: 'viewer',
    actorUserId: 'actor',
    limit: 2,
  });
  assert.equal(result.unreadCount, 7);
});

it('empty recipients are rejected before any transaction or count access', async () => {
  const f = fixture();
  await assert.rejects(
    f.api.searchNotificationsList({ recipientId: '' }),
    /recipient is required/,
  );
  await assert.rejects(f.api.countUnreadNotifications(''), /recipient is required/);
  assert.deepEqual(f.calls, []);
});

it('omits whole-post paid excerpts and media from related posts and legacy snapshots', async () => {
  const f = fixture({ premium: true });
  const result = await f.api.searchNotificationsList({ recipientId: 'viewer', limit: 2 });
  const [premium, free] = result.items;
  assert.equal(f.getQuery().select.post.select.accessMode, true);
  assert.equal(premium.title, 'A mention');
  assert.equal(premium.post?.title, 'Public title');
  assert.deepEqual(premium.templateData, {
    actor: { id: 'actor' },
    history: [{ actor: {} }],
    post: null,
  });
  assert.equal(JSON.stringify(premium).includes('secret-premium'), false);
  assert.equal(free.post?.previewText, 'Free post preview');
});
